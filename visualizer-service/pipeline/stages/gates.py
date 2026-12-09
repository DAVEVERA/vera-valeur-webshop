from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np
from PIL import Image, ImageFilter

from pipeline.stages.geometry import SurfaceGeometry


@dataclass(frozen=True)
class GateCheck:
    name: str
    passed: bool
    value: Any
    threshold: str

    def as_dict(self) -> dict:
        return {
            "name": self.name,
            "passed": self.passed,
            "value": self.value,
            "threshold": self.threshold,
        }


def _edge_map(array: np.ndarray) -> np.ndarray:
    gray = array.astype(np.float32).mean(axis=2)
    dx = np.abs(np.diff(gray, axis=1, prepend=gray[:, :1]))
    dy = np.abs(np.diff(gray, axis=0, prepend=gray[:1, :]))
    return dx + dy


def measure_rendered_scale_ratio(
    source_room: Image.Image,
    final_render: Image.Image,
    edit_region_mask: Image.Image,
    object_box: list[float] | None,
) -> float:
    """Measure actual changed-pixel bounding box height divided by expected object_box height."""
    if not object_box or len(object_box) != 4:
        return 1.0
    h = source_room.height
    expected_h_px = max(12.0, (object_box[3] - object_box[1]) * h)
    src_arr = np.asarray(source_room.convert("RGB"), dtype=np.int16)
    res_arr = np.asarray(final_render.convert("RGB"), dtype=np.int16)
    mask_arr = np.asarray(edit_region_mask.convert("L"), dtype=np.uint8) > 0
    delta = np.abs(res_arr - src_arr).mean(axis=2)
    changed = np.logical_and(mask_arr, delta >= 14.0)
    ys = np.where(changed)[0]
    if len(ys) < 10:
        return 1.0
    actual_h_px = float(ys.max() - ys.min() + 1)
    return round(actual_h_px / expected_h_px, 3)


class QualityGate:
    """Fail-closed quality gate verified before returning any visualizer render."""

    name = "visualizer-quality-gate"

    def evaluate(
        self,
        source_room: Image.Image,
        final_render: Image.Image,
        edit_region_mask: Image.Image,
        geometry: SurfaceGeometry,
        alignment: dict,
    ) -> dict:
        src_arr = np.asarray(source_room.convert("RGB"), dtype=np.int16)
        res_arr = np.asarray(final_render.convert("RGB"), dtype=np.int16)
        mask_arr = np.asarray(edit_region_mask.convert("L"), dtype=np.uint8)

        outside = mask_arr == 0
        inside = ~outside

        # 1. Pixel lock integrity outside edit_region
        outside_mae = (
            float(np.abs(res_arr[outside] - src_arr[outside]).mean())
            if outside.any()
            else 0.0
        )

        # 2. Structural edge preservation outside edit_region
        src_edges = _edge_map(src_arr)
        res_edges = _edge_map(res_arr)
        edge_guard = (
            np.asarray(edit_region_mask.convert("L").filter(ImageFilter.MaxFilter(5)), dtype=np.uint8)
            == 0
        )
        if edge_guard.sum() > 32 and src_edges[edge_guard].std() > 1e-6 and res_edges[edge_guard].std() > 1e-6:
            edge_similarity = float(np.corrcoef(res_edges[edge_guard], src_edges[edge_guard])[0, 1])
        else:
            edge_similarity = 1.0
        if not np.isfinite(edge_similarity):
            edge_similarity = 0.0

        # 3. Verify magenta guide border (#FF00FF) was completely removed
        border_band = np.logical_and(
            np.asarray(edit_region_mask.convert("L").filter(ImageFilter.MaxFilter(5)), dtype=np.uint8) > 0,
            np.asarray(edit_region_mask.convert("L").filter(ImageFilter.MinFilter(5)), dtype=np.uint8) == 0,
        )
        if border_band.any():
            border_pixels = res_arr[border_band]
            magenta_hits = int(
                np.logical_and.reduce(
                    (
                        border_pixels[:, 0] > 220,
                        border_pixels[:, 1] < 40,
                        border_pixels[:, 2] > 220,
                    )
                ).sum()
            )
            magenta_ratio = magenta_hits / max(1, int(border_band.sum()))
        else:
            magenta_ratio = 0.0

        # 4. Product placement change is actually present inside edit_region
        inside_delta = (
            float(np.abs(res_arr[inside] - src_arr[inside]).mean())
            if inside.any()
            else 0.0
        )

        # 5. Alignment sanity check
        zoom_err = abs(float(alignment.get("zoom", 1.0)) - 1.0)
        shift_err = max(abs(float(alignment.get("dx", 0.0))), abs(float(alignment.get("dy", 0.0))))
        align_ok = zoom_err <= 0.15 and shift_err <= 0.08

        checks = [
            GateCheck("outside_edit_region_preserved", outside_mae <= 0.05, round(outside_mae, 4), "MAE <= 0.05"),
            GateCheck("outside_structure_preserved", edge_similarity >= 0.985, round(edge_similarity, 4), ">= 0.985"),
            GateCheck("magenta_border_removed", magenta_ratio <= 0.005, round(magenta_ratio, 5), "<= 0.005"),
            GateCheck("product_change_present", inside_delta >= 1.5, round(inside_delta, 3), ">= 1.5"),
            GateCheck("perspective_geometry_valid", geometry.perspective_valid, geometry.perspective_valid, "convex 4-corner quad"),
            GateCheck("alignment_within_bounds", align_ok, f"zoom_err={zoom_err:.4f}, shift={shift_err:.4f}", "zoom<=0.15 & shift<=0.08"),
        ]
        return {
            "passed": all(c.passed for c in checks),
            "checks": [c.as_dict() for c in checks],
        }
