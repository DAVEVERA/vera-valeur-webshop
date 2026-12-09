from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from models import SceneSurface


@dataclass(frozen=True)
class SurfaceGeometry:
    """Computed homography & scale metrics for a 4-corner tabletop/surface polygon."""

    surface_id: str
    quad_px: list[list[float]]  # [TL, TR, BR, BL] in pixel coordinates
    perspective_valid: bool
    px_per_cm_center: float
    px_per_cm_at_anchor: float
    foreshortening_ratio: float  # top_width / bottom_width
    homography: list[list[float]]  # 3x3 matrix mapping real-world cm (x, y) -> image px (u, v)


def _distance(a: list[float], b: list[float]) -> float:
    return math.hypot(b[0] - a[0], b[1] - a[1])


def _polygon_area(points: list[list[float]]) -> float:
    return (
        abs(
            sum(
                points[i][0] * points[(i + 1) % len(points)][1]
                - points[(i + 1) % len(points)][0] * points[i][1]
                for i in range(len(points))
            )
        )
        / 2.0
    )


def _is_convex(points: list[list[float]]) -> bool:
    signs: list[bool] = []
    for i in range(4):
        a = points[i]
        b = points[(i + 1) % 4]
        c = points[(i + 2) % 4]
        cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        if abs(cross) > 1e-6:
            signs.append(cross > 0)
    return bool(signs) and all(v == signs[0] for v in signs)


def bilinear_point(quad: list[list[float]], u: float, v: float) -> tuple[float, float]:
    """Map surface coordinates (u in [0,1] left->right, v in [0,1] back->front) to image pixels."""
    u = max(0.0, min(1.0, u))
    v = max(0.0, min(1.0, v))
    left_x = quad[0][0] * (1.0 - v) + quad[3][0] * v
    left_y = quad[0][1] * (1.0 - v) + quad[3][1] * v
    right_x = quad[1][0] * (1.0 - v) + quad[2][0] * v
    right_y = quad[1][1] * (1.0 - v) + quad[2][1] * v
    return (
        left_x * (1.0 - u) + right_x * u,
        left_y * (1.0 - u) + right_y * u,
    )


def solve_homography(
    world_cm_corners: list[tuple[float, float]],
    image_px_corners: list[list[float]],
) -> np.ndarray:
    """Solve 3x3 planar homography H such that [u, v, 1]^T ~ H @ [x_cm, y_cm, 1]^T via DLT/SVD."""
    rows = []
    for (x, y), (u, v) in zip(world_cm_corners, image_px_corners):
        rows.append([-x, -y, -1.0, 0.0, 0.0, 0.0, u * x, u * y, u])
        rows.append([0.0, 0.0, 0.0, -x, -y, -1.0, v * x, v * y, v])
    A = np.asarray(rows, dtype=np.float64)
    _, _, vt = np.linalg.svd(A)
    h = vt[-1].reshape(3, 3)
    if abs(h[2, 2]) > 1e-9:
        h = h / h[2, 2]
    return h


def project_cm_to_px(H: np.ndarray, x_cm: float, y_cm: float) -> tuple[float, float]:
    vec = H @ np.array([x_cm, y_cm, 1.0], dtype=np.float64)
    w = vec[2] if abs(vec[2]) > 1e-9 else 1e-9
    return float(vec[0] / w), float(vec[1] / w)


def local_px_per_cm(H: np.ndarray, x_cm: float, y_cm: float) -> float:
    """Compute local horizontal pixels-per-cm at a real-world surface point using homography Jacobian."""
    p0 = project_cm_to_px(H, x_cm, y_cm)
    p1 = project_cm_to_px(H, x_cm + 1.0, y_cm)
    scale = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    return max(0.5, scale)


SURFACE_TYPE_SANE_WIDTH_CM: list[tuple[tuple[str, ...], float]] = [
    (("salontafel", "coffee_table", "coffee table", "lounge_table"), 105.0),
    (("bijzettafel", "side_table", "side table", "end_table", "nightstand"), 48.0),
    (("eettafel", "dining_table", "dining table"), 180.0),
    (("dressoir", "sideboard", "console", "balie", "counter", "reception", "credence", "credenza", "mantel"), 160.0),
    (("vensterbank", "windowsill", "window_sill"), 120.0),
]


def _sane_width_cm_for_surface(surface: SceneSurface) -> float:
    blob = f"{surface.type} {surface.label}".lower()
    for keywords, width_cm in SURFACE_TYPE_SANE_WIDTH_CM:
        if any(k in blob for k in keywords):
            return width_cm
    return 140.0


class SurfaceGeometryEstimator:
    """Computes homography and physically calibrated px_per_cm from Phase-1 surface polygons."""

    name = "homography-surface-geometry"

    def estimate(
        self,
        surface: SceneSurface,
        image_size: tuple[int, int],
        anchor_norm: list[float] | None = None,
    ) -> SurfaceGeometry:
        width, height = image_size
        quad_px = [[pt[0] * width, pt[1] * height] for pt in surface.polygon]

        top_w = _distance(quad_px[0], quad_px[1])
        bottom_w = _distance(quad_px[3], quad_px[2])
        left_h = _distance(quad_px[0], quad_px[3])
        right_h = _distance(quad_px[1], quad_px[2])
        area = _polygon_area(quad_px)

        valid = bool(
            _is_convex(quad_px)
            and area >= 40.0
            and min(top_w, bottom_w) >= 24.0
            and min(left_h, right_h) >= 4.0
        )

        # Cross-check estimated_width_cm against sane architectural width for this surface type
        sane_w_cm = _sane_width_cm_for_surface(surface)
        raw_w_cm = max(10.0, float(surface.estimated_width_cm))
        # Prevent severe underestimation of table width (which inflates px_per_cm)
        w_cm = max(raw_w_cm, sane_w_cm * 0.72)
        d_cm = max(10.0, float(surface.estimated_depth_cm))
        world_corners = [(0.0, 0.0), (w_cm, 0.0), (w_cm, d_cm), (0.0, d_cm)]

        avg_w_px = max(1.0, (top_w + bottom_w) / 2.0)
        ref_px_per_cm = avg_w_px / sane_w_cm
        # Sanity ceiling: a full interior room photo typically spans at least ~155 cm vertically
        max_sane_px_per_cm = min(ref_px_per_cm * 1.35, max(1.5, height / 155.0))
        min_sane_px_per_cm = max(0.5, ref_px_per_cm * 0.45)

        if valid:
            H = solve_homography(world_corners, quad_px)
            center_scale = local_px_per_cm(H, w_cm * 0.5, d_cm * 0.5)

            # Map anchor into surface-local (u, v) via inverse homography if provided
            if anchor_norm and len(anchor_norm) == 2:
                try:
                    H_inv = np.linalg.inv(H)
                    ax, ay = anchor_norm[0] * width, anchor_norm[1] * height
                    world_pt = H_inv @ np.array([ax, ay, 1.0], dtype=np.float64)
                    w_val = world_pt[2] if abs(world_pt[2]) > 1e-9 else 1e-9
                    wx = max(0.0, min(w_cm, float(world_pt[0] / w_val)))
                    wy = max(0.0, min(d_cm, float(world_pt[1] / w_val)))
                    anchor_scale = local_px_per_cm(H, wx, wy)
                except np.linalg.LinAlgError:
                    anchor_scale = center_scale
            else:
                anchor_scale = center_scale
        else:
            # Fallback to bilinear width estimate
            H = np.eye(3, dtype=np.float64)
            center_scale = max(0.5, avg_w_px / w_cm)
            anchor_scale = center_scale

        # Clamp px_per_cm to physically plausible bounds so objects can never be 2-3x oversized
        center_scale = max(min_sane_px_per_cm, min(max_sane_px_per_cm, center_scale))
        anchor_scale = max(min_sane_px_per_cm, min(max_sane_px_per_cm, anchor_scale))

        foreshortening = top_w / max(1.0, bottom_w)
        return SurfaceGeometry(
            surface_id=surface.id,
            quad_px=quad_px,
            perspective_valid=valid,
            px_per_cm_center=round(center_scale, 3),
            px_per_cm_at_anchor=round(anchor_scale, 3),
            foreshortening_ratio=round(foreshortening, 4),
            homography=[[round(float(v), 6) for v in row] for row in H.tolist()],
        )
