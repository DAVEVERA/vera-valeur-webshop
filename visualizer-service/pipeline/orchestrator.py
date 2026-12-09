from __future__ import annotations

import logging
import time
from dataclasses import dataclass, field
from io import BytesIO
from typing import Any, Callable, Optional

from PIL import Image

from catalog import resolve_product
from config import Settings
from models import MasksJson, QualityOption, SceneBlocker, SceneJson, SceneSurface, StageTrace
from pipeline.stages.analyzer import AnalyzerPort, ClaudeSceneAnalyzer, StubSceneAnalyzer
from pipeline.stages.compositor import PixelLockCompositor
from pipeline.stages.gates import QualityGate, measure_rendered_scale_ratio

StageCallback = Callable[[str, int, str, dict[str, Any]], None]
logger = logging.getLogger("visualizer.orchestrator")
from pipeline.stages.geometry import SurfaceGeometry, SurfaceGeometryEstimator
from pipeline.stages.render_gemini import GeminiFlashImageRenderer, RendererPort, StubGeminiRenderer
from pipeline.stages.segmenter import FalSam3Segmenter, SegmenterPort, StubSam3Segmenter
from storage import PrivateStorage


@dataclass
class Phase1Result:
    scene: SceneJson
    geometries: dict[str, SurfaceGeometry]
    fatal_blockers: list[SceneBlocker]
    needs_surface_choice: bool
    traces: list[StageTrace] = field(default_factory=list)


@dataclass
class Phase2And3Result:
    image: Image.Image
    png_bytes: bytes
    masks: MasksJson
    geometry: SurfaceGeometry
    quality_report: dict
    traces: list[StageTrace] = field(default_factory=list)


class VisualizerOrchestrator:
    """3-phase interior visualizer pipeline + pixel lock with per-stage traces & timings."""

    def __init__(
        self,
        settings: Settings,
        storage: PrivateStorage,
        *,
        analyzer: Optional[AnalyzerPort] = None,
        segmenter: Optional[SegmenterPort] = None,
        renderer: Optional[RendererPort] = None,
    ) -> None:
        self.settings = settings
        self.storage = storage
        self.geometry_estimator = SurfaceGeometryEstimator()
        self.compositor = PixelLockCompositor(feather_px=settings.pixel_lock_feather_px)
        self.gate = QualityGate()

        if analyzer is not None:
            self.analyzer: AnalyzerPort = analyzer
        elif not settings.use_stub_providers and settings.anthropic_api_key:
            self.analyzer = ClaudeSceneAnalyzer(settings.anthropic_api_key, settings.claude_model)
        else:
            self.analyzer = StubSceneAnalyzer()

        if segmenter is not None:
            self.segmenter: SegmenterPort = segmenter
        elif not settings.use_stub_providers and settings.fal_key:
            self.segmenter = FalSam3Segmenter(
                settings.fal_key,
                storage,
                model=settings.sam3_model,
                min_score=settings.sam3_min_score,
                max_occluder_masks=settings.sam3_max_occluder_masks,
                edit_margin=settings.edit_region_margin,
            )
        else:
            self.segmenter = StubSam3Segmenter(storage, edit_margin=settings.edit_region_margin)

        if renderer is not None:
            self.renderer: RendererPort = renderer
        elif not settings.use_stub_providers and settings.gemini_api_key:
            self.renderer = GeminiFlashImageRenderer(
                settings.gemini_api_key,
                model=settings.gemini_model,
                assets_dir=settings.product_assets_dir,
                thinking_level=settings.gemini_thinking_level,
                safety_retry_tolerance=settings.gemini_safety_retry_tolerance,
            )
        else:
            self.renderer = StubGeminiRenderer(assets_dir=settings.product_assets_dir)

    @staticmethod
    def _timed_stage(
        traces: list[StageTrace],
        name: str,
        adapter: str,
        fn: Callable,
        meta_fn: Optional[Callable[[object], dict]] = None,
    ):
        started = time.perf_counter()
        try:
            result = fn()
        except Exception as exc:
            traces.append(
                StageTrace(
                    name=name,
                    adapter=adapter,
                    duration_ms=round((time.perf_counter() - started) * 1000, 2),
                    status="failed",
                    metadata={"error": str(exc)},
                )
            )
            raise
        traces.append(
            StageTrace(
                name=name,
                adapter=adapter,
                duration_ms=round((time.perf_counter() - started) * 1000, 2),
                status="ok",
                metadata=meta_fn(result) if meta_fn else {},
            )
        )
        return result

    def run_phase1(
        self,
        room_image: Image.Image,
        skus: list[str],
        *,
        ignore_low_light: bool = False,
        on_stage: Optional[StageCallback] = None,
    ) -> Phase1Result:
        """Phase 1: Claude Sonnet 5.5 scene analysis + surface homography geometry.

        Early exits if fatal blockers are present (not_a_room, low_light, etc.).
        A 'person' blocker does NOT stop rendering because pixel lock protects faces.
        """
        traces: list[StageTrace] = []
        spec = resolve_product(skus[0]) if skus else resolve_product("facetvaas-roze")

        if on_stage:
            on_stage(
                "analysing",
                15,
                "Ruimte & licht analyseren",
                {"product_name": spec.name},
            )

        scene: SceneJson = self._timed_stage(
            traces,
            "phase1_scene_analysis",
            self.analyzer.name,
            lambda: self.analyzer.analyze(room_image, skus),
            meta_fn=lambda s: {
                "surfaces": len(s.surfaces),
                "blockers": [b.code for b in s.blockers],
                "key_kelvin": s.lighting.key_kelvin,
            },
        )

        fatal = scene.fatal_blockers(ignore_low_light=ignore_low_light)
        if fatal:
            return Phase1Result(
                scene=scene,
                geometries={},
                fatal_blockers=fatal,
                needs_surface_choice=False,
                traces=traces,
            )

        if on_stage:
            on_stage(
                "geometry",
                28,
                "Perspectief & schaal berekenen",
                {
                    "surfaces_count": len(scene.surfaces),
                    "room_type": scene.room.type,
                    "key_kelvin": scene.lighting.key_kelvin,
                    "shadow_direction_deg": scene.lighting.shadow_direction_deg,
                    "product_name": spec.name,
                },
            )

        # Compute homography & refined px_per_cm for each detected surface
        def _compute_all_geometries() -> dict[str, SurfaceGeometry]:
            geos: dict[str, SurfaceGeometry] = {}
            for surface in scene.surfaces:
                placement = next((p for p in scene.placements if p.surface_id == surface.id), None)
                geo = self.geometry_estimator.estimate(
                    surface,
                    room_image.size,
                    anchor_norm=placement.anchor if placement else None,
                )
                surface.px_per_cm = geo.px_per_cm_center
                if placement is not None:
                    placement.px_per_cm = geo.px_per_cm_at_anchor
                geos[surface.id] = geo
            return geos

        geometries: dict[str, SurfaceGeometry] = self._timed_stage(
            traces,
            "phase1_geometry_homography",
            self.geometry_estimator.name,
            _compute_all_geometries,
            meta_fn=lambda g: {
                sid: {"px_per_cm": val.px_per_cm_at_anchor, "valid": val.perspective_valid}
                for sid, val in g.items()
            },
        )

        # Skip awaiting_choice when there is exactly 1 clear surface
        needs_choice = len(scene.surfaces) != 1
        if needs_choice and on_stage:
            on_stage(
                "awaiting_choice",
                35,
                "Kies een plaatsingsvlak",
                {
                    "surfaces_count": len(scene.surfaces),
                    "room_type": scene.room.type,
                    "key_kelvin": scene.lighting.key_kelvin,
                    "shadow_direction_deg": scene.lighting.shadow_direction_deg,
                    "product_name": spec.name,
                },
            )
        return Phase1Result(
            scene=scene,
            geometries=geometries,
            fatal_blockers=[],
            needs_surface_choice=needs_choice,
            traces=traces,
        )

    def run_phase2_and_3(
        self,
        room_image: Image.Image,
        image_url: str,
        scene: SceneJson,
        *,
        surface_id: Optional[str],
        anchor: Optional[list[float]],
        skus: list[str],
        quality: QualityOption,
        job_id: str,
        on_stage: Optional[StageCallback] = None,
    ) -> Phase2And3Result:
        """Phase 2 (SAM 3 segmentation) -> Phase 3 (Gemini 3.1 Flash Image) -> Compositor -> Quality Gate."""
        traces: list[StageTrace] = []
        spec = resolve_product(skus[0]) if skus else resolve_product("facetvaas-roze")
        base_meta: dict[str, Any] = {
            "surfaces_count": len(scene.surfaces),
            "room_type": scene.room.type,
            "key_kelvin": scene.lighting.key_kelvin,
            "shadow_direction_deg": scene.lighting.shadow_direction_deg,
            "product_name": spec.name,
        }

        # Resolve target surface & anchor (supports manual placement when surfaces[] is empty)
        surface = next((s for s in scene.surfaces if s.id == surface_id), None)
        if surface is None and scene.surfaces:
            surface = scene.surfaces[0]
        if surface is None:
            ax, ay = anchor if anchor and len(anchor) == 2 else (0.5, 0.65)
            surface = SceneSurface(
                id=surface_id or "manual-surface",
                label="Gekozen vlak",
                type="table",
                polygon=[
                    [max(0.05, ax - 0.20), max(0.05, ay - 0.08)],
                    [min(0.95, ax + 0.20), max(0.05, ay - 0.08)],
                    [min(0.95, ax + 0.22), min(0.95, ay + 0.08)],
                    [max(0.05, ax - 0.22), min(0.95, ay + 0.08)],
                ],
                estimated_width_cm=120.0,
                estimated_depth_cm=60.0,
                px_per_cm=max(1.5, round((room_image.width * 0.40) / 120.0, 2)),
                confidence=0.80,
            )

        placement = next((p for p in scene.placements if p.surface_id == surface.id), None)
        resolved_anchor = anchor or (placement.anchor if placement else [0.5, 0.65])
        occluder_prompts = placement.occluders if placement else []

        # Recompute geometry at exact chosen anchor
        geo: SurfaceGeometry = self._timed_stage(
            traces,
            "geometry_anchor_scale",
            self.geometry_estimator.name,
            lambda: self.geometry_estimator.estimate(surface, room_image.size, resolved_anchor),
            meta_fn=lambda g: {"px_per_cm": g.px_per_cm_at_anchor, "valid": g.perspective_valid},
        )

        # Phase 2: SAM 3 segmentation (surface + occluders + 6% edit_region)
        if on_stage:
            on_stage(
                "detecting",
                50,
                "Diepte & voorgrond maskeren (SAM 3)",
                base_meta,
            )
        seg = self._timed_stage(
            traces,
            "phase2_sam3_segmentation",
            self.segmenter.name,
            lambda: self.segmenter.segment(
                room_image,
                image_url,
                surface,
                resolved_anchor,
                skus,
                geo.px_per_cm_at_anchor,
                occluder_prompts,
                job_id,
            ),
            meta_fn=lambda s: {
                "confidence": s.masks_json.confidence,
                "fallback_used": s.masks_json.fallback_used,
                "occluders": len(s.masks_json.occluder_mask_urls),
                "edit_region": s.masks_json.edit_region,
            },
        )
        base_meta["confidence"] = seg.masks_json.confidence

        # Phase 3: Gemini 3.1 Flash Image (6 reference images, exact object_box magenta guide, 1K/2K)
        if on_stage:
            on_stage(
                "rendering",
                70,
                "Fotorealistische compositie renderen",
                base_meta,
            )
        target_object_box = seg.masks_json.object_box or seg.masks_json.edit_region
        rendered = self._timed_stage(
            traces,
            "phase3_gemini_render",
            self.renderer.name,
            lambda: self.renderer.render(
                room_image,
                scene,
                surface,
                resolved_anchor,
                seg.masks_json.edit_region,
                skus,
                geo.px_per_cm_at_anchor,
                quality=quality,
                object_box=target_object_box,
                retry_smaller=False,
            ),
            meta_fn=lambda r: {
                "provider": r.provider,
                "model": r.model,
                "quality": r.quality,
                "ref_images": r.reference_image_count,
                "safety_retried": r.safety_retried,
                "object_box": target_object_box,
            },
        )

        # Post-processing: align -> pixel lock -> occluders -> grain matching
        if on_stage:
            on_stage(
                "compositing",
                88,
                "Licht, pixel lock & korrel verfijnen",
                base_meta,
            )
        comp = self._timed_stage(
            traces,
            "post_pixel_lock_composite",
            self.compositor.name,
            lambda: self.compositor.composite(
                room_image,
                rendered.image,
                seg.edit_region_mask,
                occluder_mask=seg.occluder_mask,
                placement_mask=seg.placement_mask,
            ),
            meta_fn=lambda c: {
                "realigned": c.realigned,
                "alignment": c.alignment,
                "occluder_pixels": c.occluder_pixels_restored,
                "grain_sigma_added": c.grain_sigma_added,
            },
        )

        # Scale sanity check: if live rendered object exceeds 1.35x expected object_box height, auto-retry once
        scale_ratio = measure_rendered_scale_ratio(
            room_image, comp.image, seg.edit_region_mask, target_object_box
        )
        if scale_ratio > 1.35 and rendered.provider != "stub":
            logger.warning(
                "Rendered object oversized (scale_ratio=%.2f > 1.35) for job_id=%s; retrying smaller",
                scale_ratio,
                job_id,
            )
            rendered = self._timed_stage(
                traces,
                "phase3_gemini_scale_retry",
                self.renderer.name,
                lambda: self.renderer.render(
                    room_image,
                    scene,
                    surface,
                    resolved_anchor,
                    seg.masks_json.edit_region,
                    skus,
                    geo.px_per_cm_at_anchor,
                    quality=quality,
                    object_box=target_object_box,
                    retry_smaller=True,
                ),
                meta_fn=lambda r: {
                    "previous_scale_ratio": scale_ratio,
                    "object_box": target_object_box,
                },
            )
            comp = self._timed_stage(
                traces,
                "post_pixel_lock_composite_retry",
                self.compositor.name,
                lambda: self.compositor.composite(
                    room_image,
                    rendered.image,
                    seg.edit_region_mask,
                    occluder_mask=seg.occluder_mask,
                    placement_mask=seg.placement_mask,
                ),
                meta_fn=lambda c: {"realigned": c.realigned},
            )
            scale_ratio = measure_rendered_scale_ratio(
                room_image, comp.image, seg.edit_region_mask, target_object_box
            )

        # Quality Gate before returning render
        if on_stage:
            on_stage(
                "verifying",
                95,
                "Kwaliteitscontrole uitvoeren",
                base_meta,
            )
        report = self._timed_stage(
            traces,
            "quality_gate",
            self.gate.name,
            lambda: self.gate.evaluate(
                room_image,
                comp.image,
                seg.edit_region_mask,
                geo,
                comp.alignment,
            ),
            meta_fn=lambda r: {"passed": r["passed"], "scale_ratio": scale_ratio},
        )
        report["scale_ratio"] = scale_ratio

        buf = BytesIO()
        comp.image.save(buf, format="PNG", optimize=True)
        return Phase2And3Result(
            image=comp.image,
            png_bytes=buf.getvalue(),
            masks=seg.masks_json,
            geometry=geo,
            quality_report=report,
            traces=traces,
        )
