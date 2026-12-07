from __future__ import annotations

import numpy as np
from PIL import Image, ImageDraw

from config import Settings
from models import SceneBlocker, SceneSurface
from pipeline.orchestrator import VisualizerOrchestrator
from pipeline.stages import geometry_align
from pipeline.stages.analyzer import StubSceneAnalyzer
from pipeline.stages.compositor import PixelLockCompositor
from pipeline.stages.gates import QualityGate
from pipeline.stages.geometry import SurfaceGeometryEstimator
from pipeline.stages.render_gemini import (
    MAGENTA,
    StubGeminiRenderer,
    build_gemini_prompt,
    draw_magenta_edit_border,
)
from pipeline.stages.segmenter import StubSam3Segmenter, compute_edit_region
from storage import PrivateStorage


def _make_textured_room(width: int = 800, height: int = 600, noise_sigma: float = 0.0) -> Image.Image:
    """Create a synthetic room image with clear architectural edges (window, wall, table)."""
    img = Image.new("RGB", (width, height), (235, 229, 220))
    draw = ImageDraw.Draw(img)
    # Wall paneling lines
    for x in range(80, width, 120):
        draw.line((x, 0, x, height), fill=(210, 202, 192), width=3)
    # Window frame on left
    draw.rectangle((40, 60, 210, 320), fill=(248, 250, 252), outline=(95, 88, 82), width=6)
    draw.line((125, 60, 125, 320), fill=(95, 88, 82), width=4)
    draw.line((40, 190, 210, 190), fill=(95, 88, 82), width=4)
    # Framed picture on right wall
    draw.rectangle((600, 90, 740, 260), fill=(186, 168, 152), outline=(65, 58, 52), width=5)
    # Dining table trapezoid
    draw.polygon(
        [(176, 336), (624, 336), (680, 468), (120, 468)],
        fill=(162, 128, 98),
        outline=(110, 82, 58),
    )
    if noise_sigma > 0:
        rng = np.random.default_rng(123)
        arr = np.asarray(img, dtype=np.float32)
        arr = np.clip(arr + rng.normal(0.0, noise_sigma, size=arr.shape), 0, 255)
        img = Image.fromarray(arr.astype(np.uint8), "RGB")
    return img


def test_geometry_homography_and_px_per_cm():
    surface = SceneSurface(
        id="table-1",
        label="Eettafel",
        type="dining_table",
        polygon=[[0.22, 0.56], [0.78, 0.56], [0.85, 0.78], [0.15, 0.78]],
        estimated_width_cm=160.0,
        estimated_depth_cm=85.0,
        px_per_cm=3.0,
        confidence=0.92,
    )
    estimator = SurfaceGeometryEstimator()
    geo = estimator.estimate(surface, (1000, 750), anchor_norm=[0.50, 0.70])
    assert geo.perspective_valid is True
    # Front of table (y=0.78) is wider than back (y=0.56), so foreshortening < 1.0
    assert geo.foreshortening_ratio < 1.0
    # Center width is ~630px for 160cm => ~3.9 px/cm
    assert 3.0 <= geo.px_per_cm_center <= 5.0
    assert geo.px_per_cm_at_anchor > geo.px_per_cm_center * 0.95


def test_analyzer_person_blocker_does_not_stop_render():
    room = _make_textured_room()
    analyzer = StubSceneAnalyzer(
        inject_blockers=[
            SceneBlocker(code="person", message="Persoon gedetecteerd.", fatal=True)
        ]
    )
    scene = analyzer.analyze(room, ["facetvaas-roze"])
    assert len(scene.blockers) == 1
    assert scene.blockers[0].code == "person"
    assert scene.blockers[0].fatal is False
    assert scene.fatal_blockers() == []

    # Fatal not_a_room blocker DOES stop render
    analyzer_fatal = StubSceneAnalyzer(
        inject_blockers=[
            SceneBlocker(code="not_a_room", message="Geen interieurfoto.", fatal=True)
        ]
    )
    scene_fatal = analyzer_fatal.analyze(room, ["facetvaas-roze"])
    assert len(scene_fatal.fatal_blockers()) == 1

    # low_light is fatal unless ignore_low_light=True
    dark_img = Image.new("RGB", (400, 300), (8, 8, 8))
    scene_dark = StubSceneAnalyzer().analyze(dark_img, ["facetvaas-roze"])
    assert any(b.code == "low_light" for b in scene_dark.fatal_blockers(ignore_low_light=False))
    assert scene_dark.fatal_blockers(ignore_low_light=True) == []


def test_segmenter_edit_region_margin_and_fallback(tmp_path):
    settings = Settings(local_storage_dir=tmp_path, dry_run=True)
    storage = PrivateStorage(settings)
    room = _make_textured_room()
    scene = StubSceneAnalyzer().analyze(room, ["pioenen-roze-facetvaas"])
    surface = scene.surfaces[0]

    edit_0 = compute_edit_region(room.size, [0.5, 0.66], ["pioenen-roze-facetvaas"], 3.5, margin=0.0)
    edit_6 = compute_edit_region(room.size, [0.5, 0.66], ["pioenen-roze-facetvaas"], 3.5, margin=0.06)
    assert edit_6[0] < edit_0[0]
    assert edit_6[2] > edit_0[2]

    seg = StubSam3Segmenter(storage, simulate_low_score=True).segment(
        room,
        "http://localhost/room.jpg",
        surface,
        [0.5, 0.66],
        ["pioenen-roze-facetvaas"],
        3.5,
        ["chair"],
        "job-1",
    )
    assert seg.masks_json.fallback_used is True
    assert len(seg.masks_json.occluder_mask_urls) == 1
    assert seg.masks_json.placement_mask_url.startswith("http://localhost:8000/v1/files/")


def test_gemini_prompt_and_6_reference_images():
    room = _make_textured_room()
    scene = StubSceneAnalyzer().analyze(room, ["facetvaas-saliegroen"])
    surface = scene.surfaces[0]
    edit_region = [0.35, 0.30, 0.65, 0.72]

    bordered = draw_magenta_edit_border(room, edit_region)
    arr = np.asarray(bordered)
    magenta_pixels = np.logical_and.reduce((arr[..., 0] == 255, arr[..., 1] == 0, arr[..., 2] == 255)).sum()
    assert magenta_pixels > 50

    prompt = build_gemini_prompt(scene, surface, [0.5, 0.66], edit_region, ["facetvaas-saliegroen"], 3.5, "1K")
    assert f"{scene.lighting.key_kelvin}K" in prompt
    assert f"{scene.lighting.shadow_direction_deg:.1f}" in prompt
    assert "REMOVE" in prompt.upper() and "MAGENTA" in prompt.upper()

    render_out = StubGeminiRenderer().render(
        room, scene, surface, [0.5, 0.66], edit_region, ["facetvaas-saliegroen"], 3.5, "1K"
    )
    assert render_out.reference_image_count == 6
    assert render_out.image.size == room.size


def test_geometry_align_detects_and_corrects_zoom():
    room = _make_textured_room(640, 480)
    # Simulate a slight 1.04x zoom-out drift (output zoomed in by 1.04x -> crop box inside)
    w, h = room.size
    z = 1.04
    margin_x = w * (1.0 - 1.0 / z) / 2.0
    margin_y = h * (1.0 - 1.0 / z) / 2.0
    drifted = room.crop((margin_x, margin_y, w - margin_x, h - margin_y)).resize((w, h), Image.Resampling.LANCZOS)

    mask = Image.new("L", room.size, 0)
    ImageDraw.Draw(mask).rectangle((240, 180, 400, 340), fill=255)

    measured = geometry_align.measure(room, drifted, placement_mask=mask)
    assert abs(measured["zoom"] - (1.0 / z)) < 0.02 or measured["fit"] > 0.7


def test_compositor_pixel_lock_occluders_and_grain():
    room = _make_textured_room(640, 480, noise_sigma=4.5)
    # Candidate modifies the whole image (simulating unwanted AI drift outside edit_region)
    candidate = Image.new("RGB", room.size, (180, 120, 110))
    edit_mask = Image.new("L", room.size, 0)
    ImageDraw.Draw(edit_mask).rectangle((220, 150, 420, 360), fill=255)

    occluder_mask = Image.new("L", room.size, 0)
    ImageDraw.Draw(occluder_mask).rectangle((240, 290, 290, 350), fill=255)

    comp = PixelLockCompositor(feather_px=8).composite(
        room,
        candidate,
        edit_mask,
        occluder_mask=occluder_mask,
    )
    src_arr = np.asarray(room, dtype=np.int16)
    res_arr = np.asarray(comp.image, dtype=np.int16)
    outside = np.asarray(edit_mask) == 0
    occ_bool = np.asarray(occluder_mask) > 127

    # 1. Hard pixel lock outside edit_region: 0.0 MAE
    assert float(np.abs(res_arr[outside] - src_arr[outside]).mean()) == 0.0
    # 2. Occluder pixels restored 100% from original source room
    assert float(np.abs(res_arr[occ_bool] - src_arr[occ_bool]).mean()) == 0.0
    assert comp.occluder_pixels_restored == int(occ_bool.sum())
    # 3. Film grain added because smooth candidate had lower noise than noisy source
    assert comp.grain_sigma_added > 0.0


def test_quality_gate_rejects_magenta_border_residue():
    room = _make_textured_room()
    edit_region = [0.35, 0.30, 0.65, 0.72]
    edit_mask = Image.new("L", room.size, 0)
    w, h = room.size
    ImageDraw.Draw(edit_mask).rectangle(
        (round(edit_region[0] * w), round(edit_region[1] * h), round(edit_region[2] * w), round(edit_region[3] * h)),
        fill=255,
    )
    # Leave magenta border unremoved
    bad_render = draw_magenta_edit_border(room, edit_region)
    surface = StubSceneAnalyzer().analyze(room, ["facetvaas-roze"]).surfaces[0]
    geo = SurfaceGeometryEstimator().estimate(surface, room.size)

    report = QualityGate().evaluate(
        room, bad_render, edit_mask, geo, {"zoom": 1.0, "dx": 0.0, "dy": 0.0}
    )
    assert report["passed"] is False
    magenta_check = next(c for c in report["checks"] if c["name"] == "magenta_border_removed")
    assert magenta_check["passed"] is False


def test_orchestrator_end_to_end_traces(tmp_path):
    settings = Settings(local_storage_dir=tmp_path, dry_run=True)
    storage = PrivateStorage(settings)
    orch = VisualizerOrchestrator(settings, storage)
    room = _make_textured_room()

    p1 = orch.run_phase1(room, ["pioenen-roze-facetvaas"])
    assert not p1.fatal_blockers
    assert p1.needs_surface_choice is False
    assert len(p1.traces) == 2

    p23 = orch.run_phase2_and_3(
        room,
        "http://localhost/room.jpg",
        p1.scene,
        surface_id=p1.scene.surfaces[0].id,
        anchor=p1.scene.placements[0].anchor,
        skus=["pioenen-roze-facetvaas"],
        quality="1K",
        job_id="job-e2e",
    )
    assert p23.quality_report["passed"] is True
    assert len(p23.png_bytes) > 1000
    stage_names = [t.name for t in p23.traces]
    assert stage_names == [
        "geometry_anchor_scale",
        "phase2_sam3_segmentation",
        "phase3_gemini_render",
        "post_pixel_lock_composite",
        "quality_gate",
    ]
