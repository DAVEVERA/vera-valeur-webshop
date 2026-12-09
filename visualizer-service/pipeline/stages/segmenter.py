from __future__ import annotations

from dataclasses import dataclass
from io import BytesIO
from typing import Protocol

import httpx
import numpy as np
from PIL import Image, ImageChops, ImageDraw

from catalog import resolve_product
from models import MasksJson, SceneSurface
from storage import PrivateStorage


@dataclass
class SegmentationOutput:
    masks_json: MasksJson
    placement_mask: Image.Image  # L mode, 255 on surface
    edit_region_mask: Image.Image  # L mode, 255 inside edit_region
    occluder_mask: Image.Image  # L mode, 255 on foreground occluders


class SegmenterPort(Protocol):
    name: str

    def segment(
        self,
        image: Image.Image,
        image_url: str,
        surface: SceneSurface,
        anchor: list[float],
        skus: list[str],
        px_per_cm: float,
        occluder_prompts: list[str],
        job_id: str,
    ) -> SegmentationOutput:
        ...


def compute_object_box(
    image_size: tuple[int, int],
    anchor: list[float],
    skus: list[str],
    px_per_cm: float,
) -> list[float]:
    """Compute exact physical target box [x1, y1, x2, y2] in normalized coords (NO artificial inflation)."""
    width, height = image_size
    specs = [resolve_product(s) for s in skus] or [resolve_product("facetvaas-roze")]
    total_w_cm = sum(s.width_cm for s in specs) * (0.92 if len(specs) > 1 else 1.0)
    max_h_cm = max(s.height_cm for s in specs)

    obj_w_px = max(16.0, total_w_cm * px_per_cm)
    obj_h_px = max(20.0, max_h_cm * px_per_cm)

    ax = anchor[0] * width
    ay = anchor[1] * height

    nx1 = max(0.0, min(1.0, (ax - obj_w_px / 2.0) / width))
    nx2 = max(0.0, min(1.0, (ax + obj_w_px / 2.0) / width))
    ny1 = max(0.0, min(1.0, (ay - obj_h_px) / height))
    ny2 = max(0.0, min(1.0, ay / height))

    if nx2 <= nx1:
        nx1, nx2 = max(0.0, anchor[0] - 0.02), min(1.0, anchor[0] + 0.02)
    if ny2 <= ny1:
        ny1, ny2 = max(0.0, anchor[1] - 0.03), min(1.0, anchor[1])

    return [round(nx1, 4), round(ny1, 4), round(nx2, 4), round(ny2, 4)]


def compute_edit_region(
    image_size: tuple[int, int],
    anchor: list[float],
    skus: list[str],
    px_per_cm: float,
    margin: float = 0.06,
) -> list[float]:
    """Compute pixel-lock blend window [x1, y1, x2, y2] around exact object_box for cast shadow & feathering.

    Pads object_box modestly: +30% left/right, +15% top, +18% bottom (+ optional margin),
    clamped to [0, 1]. Does NOT artificially inflate small vases to 25% of image height.
    """
    width, height = image_size
    ox1, oy1, ox2, oy2 = compute_object_box(image_size, anchor, skus, px_per_cm)
    ow = max(0.01, ox2 - ox1)
    oh = max(0.01, oy2 - oy1)

    pad_x = max(ow * 0.75, 0.055, 24.0 / max(1, width)) + (margin * 0.5)
    pad_top = max(oh * 0.38, 0.05, 24.0 / max(1, height)) + (margin * 0.25)
    pad_bottom = max(oh * 0.22, 0.03, 20.0 / max(1, height)) + (margin * 0.25)

    nx1 = max(0.0, min(1.0, ox1 - pad_x))
    ny1 = max(0.0, min(1.0, oy1 - pad_top))
    nx2 = max(0.0, min(1.0, ox2 + pad_x))
    ny2 = max(0.0, min(1.0, oy2 + pad_bottom))

    return [round(nx1, 4), round(ny1, 4), round(nx2, 4), round(ny2, 4)]


def _polygon_to_mask(size: tuple[int, int], polygon_norm: list[list[float]]) -> Image.Image:
    width, height = size
    mask = Image.new("L", size, 0)
    pts = [(round(p[0] * width), round(p[1] * height)) for p in polygon_norm]
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    return mask


def _polygon_to_box(polygon_norm: list[list[float]]) -> list[float]:
    xs = [p[0] for p in polygon_norm]
    ys = [p[1] for p in polygon_norm]
    return [round(min(xs), 4), round(min(ys), 4), round(max(xs), 4), round(max(ys), 4)]


def _box_to_mask(size: tuple[int, int], box_norm: list[float]) -> Image.Image:
    width, height = size
    mask = Image.new("L", size, 0)
    x1, y1, x2, y2 = (
        round(box_norm[0] * width),
        round(box_norm[1] * height),
        round(box_norm[2] * width),
        round(box_norm[3] * height),
    )
    ImageDraw.Draw(mask).rectangle((x1, y1, x2, y2), fill=255)
    return mask


def _mask_to_png_bytes(mask: Image.Image) -> bytes:
    buf = BytesIO()
    mask.convert("L").save(buf, format="PNG")
    return buf.getvalue()


class FalSam3Segmenter:
    """Phase 2 segmenter using SAM 3 via fal-ai/sam-3/image (2 calls + <0.55 polygon fallback)."""

    name = "fal-sam3-segmenter"

    def __init__(
        self,
        fal_key: str,
        storage: PrivateStorage,
        *,
        model: str = "fal-ai/sam-3/image",
        min_score: float = 0.55,
        max_occluder_masks: int = 6,
        edit_margin: float = 0.06,
    ) -> None:
        self.fal_key = fal_key
        self.storage = storage
        self.model = model
        self.min_score = min_score
        self.max_occluder_masks = max_occluder_masks
        self.edit_margin = edit_margin

    def _run_fal(self, arguments: dict) -> dict:
        import os
        import fal_client

        os.environ["FAL_KEY"] = self.fal_key
        return fal_client.subscribe(self.model, arguments=arguments)

    @staticmethod
    def _download_mask(url: str, size: tuple[int, int]) -> Image.Image:
        resp = httpx.get(url, timeout=30.0)
        resp.raise_for_status()
        img = Image.open(BytesIO(resp.content)).convert("L")
        if img.size != size:
            img = img.resize(size, Image.Resampling.NEAREST)
        return img.point(lambda v: 255 if v >= 128 else 0)

    def segment(
        self,
        image: Image.Image,
        image_url: str,
        surface: SceneSurface,
        anchor: list[float],
        skus: list[str],
        px_per_cm: float,
        occluder_prompts: list[str],
        job_id: str,
    ) -> SegmentationOutput:
        surface_box = _polygon_to_box(surface.polygon)
        width, height = image.size
        surface_box_px = [
            round(surface_box[0] * width),
            round(surface_box[1] * height),
            round(surface_box[2] * width),
            round(surface_box[3] * height),
        ]

        # Call 1: Placement surface with include_boxes + include_scores
        surface_prompt = surface.type.replace("_", " ")
        res1 = self._run_fal(
            {
                "image_url": image_url,
                "prompt": surface_prompt,
                "include_boxes": True,
                "include_scores": True,
            }
        )
        scores = res1.get("scores") or []
        best_score = float(scores[0]) if scores else 0.0
        fallback_used = False

        if best_score < self.min_score:
            # Fallback to Phase-1 polygon box_prompts (fal-ai/sam-3/image expects dict objects)
            fallback_used = True
            try:
                res1 = self._run_fal(
                    {
                        "image_url": image_url,
                        "box_prompts": [
                            {
                                "x_min": surface_box_px[0],
                                "y_min": surface_box_px[1],
                                "x_max": surface_box_px[2],
                                "y_max": surface_box_px[3],
                            }
                        ],
                        "include_boxes": True,
                        "include_scores": True,
                    }
                )
                scores = res1.get("scores") or []
                best_score = float(scores[0]) if scores else surface.confidence
            except Exception:
                res1 = {}
                best_score = surface.confidence

        mask_url = (res1.get("image") or {}).get("url")
        if mask_url:
            placement_mask = self._download_mask(mask_url, image.size)
        else:
            fallback_used = True
            placement_mask = _polygon_to_mask(image.size, surface.polygon)

        placement_key = f"masks/{job_id}/placement.png"
        self.storage.put_bytes(placement_key, _mask_to_png_bytes(placement_mask), "image/png")
        placement_signed_url = self.storage.create_signed_url(placement_key)

        # Call 2: Foreground occluders (return_multiple_masks=True, max_masks=6)
        occluder_mask = Image.new("L", image.size, 0)
        occluder_urls: list[str] = []
        occ_prompt = ", ".join(occluder_prompts[:6]) if occluder_prompts else "foreground object, chair, glass, candle, lamp"
        res2 = self._run_fal(
            {
                "image_url": image_url,
                "prompt": occ_prompt,
                "return_multiple_masks": True,
                "max_masks": self.max_occluder_masks,
                "include_scores": True,
            }
        )
        raw_masks = (res2.get("masks") or [])[: self.max_occluder_masks]
        for idx, item in enumerate(raw_masks):
            m_url = item.get("url") if isinstance(item, dict) else None
            if not m_url:
                continue
            m_img = self._download_mask(m_url, image.size)
            occluder_mask = ImageChops.lighter(occluder_mask, m_img)
            occ_key = f"masks/{job_id}/occluder_{idx}.png"
            self.storage.put_bytes(occ_key, _mask_to_png_bytes(m_img), "image/png")
            occluder_urls.append(self.storage.create_signed_url(occ_key))

        object_box = compute_object_box(image.size, anchor, skus, px_per_cm)
        edit_region = compute_edit_region(
            image.size, anchor, skus, px_per_cm, margin=self.edit_margin
        )
        edit_region_mask = _box_to_mask(image.size, edit_region)

        # Restrict occluders to edit_region so we only paste foreground objects overlapping the edit zone
        occluder_mask = ImageChops.multiply(occluder_mask, edit_region_mask)

        masks_json = MasksJson(
            placement_mask_url=placement_signed_url,
            placement_box=surface_box,
            occluder_mask_urls=occluder_urls,
            object_box=object_box,
            edit_region=edit_region,
            confidence=max(0.0, min(1.0, round(best_score, 4))),
            fallback_used=fallback_used,
        )
        return SegmentationOutput(
            masks_json=masks_json,
            placement_mask=placement_mask,
            edit_region_mask=edit_region_mask,
            occluder_mask=occluder_mask,
        )


class StubSam3Segmenter:
    """Deterministic local SAM 3 stub for dry-run mode and pytest."""

    name = "stub-sam3-segmenter"

    def __init__(
        self,
        storage: PrivateStorage,
        *,
        edit_margin: float = 0.06,
        simulate_low_score: bool = False,
    ) -> None:
        self.storage = storage
        self.edit_margin = edit_margin
        self.simulate_low_score = simulate_low_score

    def segment(
        self,
        image: Image.Image,
        image_url: str,
        surface: SceneSurface,
        anchor: list[float],
        skus: list[str],
        px_per_cm: float,
        occluder_prompts: list[str],
        job_id: str,
    ) -> SegmentationOutput:
        del image_url
        surface_box = _polygon_to_box(surface.polygon)
        placement_mask = _polygon_to_mask(image.size, surface.polygon)

        placement_key = f"masks/{job_id}/placement.png"
        self.storage.put_bytes(placement_key, _mask_to_png_bytes(placement_mask), "image/png")
        placement_signed_url = self.storage.create_signed_url(placement_key)

        object_box = compute_object_box(image.size, anchor, skus, px_per_cm)
        edit_region = compute_edit_region(
            image.size, anchor, skus, px_per_cm, margin=self.edit_margin
        )
        edit_region_mask = _box_to_mask(image.size, edit_region)

        occluder_mask = Image.new("L", image.size, 0)
        occluder_urls: list[str] = []
        if occluder_prompts:
            # Synthesize a small foreground occluder patch at the bottom-left of edit_region
            w, h = image.size
            ex1, ey1, ex2, ey2 = edit_region
            occ_box = (
                round((ex1 + (ex2 - ex1) * 0.08) * w),
                round((ey2 - (ey2 - ey1) * 0.16) * h),
                round((ex1 + (ex2 - ex1) * 0.22) * w),
                round(ey2 * h),
            )
            ImageDraw.Draw(occluder_mask).rectangle(occ_box, fill=255)
            occ_key = f"masks/{job_id}/occluder_0.png"
            self.storage.put_bytes(occ_key, _mask_to_png_bytes(occluder_mask), "image/png")
            occluder_urls.append(self.storage.create_signed_url(occ_key))

        fallback_used = self.simulate_low_score
        confidence = 0.88 if not fallback_used else round(surface.confidence, 4)

        masks_json = MasksJson(
            placement_mask_url=placement_signed_url,
            placement_box=surface_box,
            occluder_mask_urls=occluder_urls,
            object_box=object_box,
            edit_region=edit_region,
            confidence=confidence,
            fallback_used=fallback_used,
        )
        return SegmentationOutput(
            masks_json=masks_json,
            placement_mask=placement_mask,
            edit_region_mask=edit_region_mask,
            occluder_mask=occluder_mask,
        )
