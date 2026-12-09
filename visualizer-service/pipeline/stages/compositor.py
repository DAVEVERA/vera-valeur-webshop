from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import numpy as np
from PIL import Image, ImageChops, ImageFilter

from pipeline.stages import geometry_align


@dataclass
class CompositeOutput:
    image: Image.Image
    alignment: dict
    realigned: bool
    occluder_pixels_restored: int
    grain_sigma_added: float


class PixelLockCompositor:
    """Strict 4-step post-render compositor:
    1. Geometric alignment (cross-correlation zoom/dx/dy with placement plane masked out)
    2. Pixel Lock (8px inward feather inside edit_region, 100% original pixels restored outside)
    3. Occluder restore (paste foreground occluder masks from source room back on top)
    4. Film grain / noise matching (match high-frequency camera grain inside edit_region to source outside)
    """

    name = "pixel-lock-compositor"

    def __init__(self, feather_px: int = 14) -> None:
        self.feather_px = feather_px

    @staticmethod
    def _estimate_noise_std(image: Image.Image, mask_bool: np.ndarray) -> float:
        gray = image.convert("L")
        blurred = gray.filter(ImageFilter.GaussianBlur(radius=1.5))
        high_freq = np.asarray(gray, dtype=np.float32) - np.asarray(blurred, dtype=np.float32)
        if not mask_bool.any():
            return 0.0
        return float(np.std(high_freq[mask_bool]))

    @staticmethod
    def _inward_feathered_mask(edit_mask: Image.Image, feather_px: int) -> Image.Image:
        """Create a smooth blend mask that feathers inward by `feather_px` and stays 0 outside edit_mask."""
        hard = edit_mask.convert("L").point(lambda v: 255 if v >= 128 else 0)
        if feather_px <= 0:
            return hard
        # Erode inward so Gaussian blur reaches 0 right at the boundary without harsh edges
        erode_size = max(3, min(15, (feather_px | 1)))
        eroded = hard.filter(ImageFilter.MinFilter(erode_size))
        blurred = eroded.filter(ImageFilter.GaussianBlur(radius=max(2.0, feather_px * 0.6)))
        # Clamp strictly to hard edit_region so zero pixels bleed outside
        return ImageChops.multiply(blurred, hard)

    def composite(
        self,
        source_room: Image.Image,
        rendered_candidate: Image.Image,
        edit_region_mask: Image.Image,
        occluder_mask: Optional[Image.Image] = None,
        placement_mask: Optional[Image.Image] = None,
    ) -> CompositeOutput:
        src = source_room.convert("RGB")
        cand = rendered_candidate.convert("RGB")
        if cand.size != src.size:
            cand = cand.resize(src.size, Image.Resampling.LANCZOS)

        # Step 1: Align Gemini output to source room with placement/edit plane masked out
        align_mask = (
            ImageChops.lighter(edit_region_mask.convert("L"), placement_mask.convert("L"))
            if placement_mask is not None
            else edit_region_mask.convert("L")
        )
        alignment = geometry_align.measure(src, cand, placement_mask=align_mask)
        was_realigned = False
        if (
            not geometry_align.aligned(alignment)
            and geometry_align.correctable(alignment)
            and abs(float(alignment.get("zoom", 1.0)) - 1.0) > 0.01
        ):
            cand = geometry_align.realign(cand, alignment, src.size)
            was_realigned = True

        # Step 2: Pixel Lock — 8px feather inside edit_region, 100% exact original pixels outside
        hard_edit = edit_region_mask.convert("L").point(lambda v: 255 if v >= 128 else 0)
        feathered = self._inward_feathered_mask(hard_edit, self.feather_px)
        blended = Image.composite(cand, src, feathered)

        blended_arr = np.asarray(blended, dtype=np.uint8).copy()
        src_arr = np.asarray(src, dtype=np.uint8)
        hard_arr = np.asarray(hard_edit, dtype=np.uint8)
        outside_bool = hard_arr == 0
        # Hard pixel lock: guarantee 0.0 MAE outside edit_region
        blended_arr[outside_bool] = src_arr[outside_bool]
        locked = Image.fromarray(blended_arr, "RGB")

        # Step 3: Paste foreground occluders from source room back on top
        occluder_pixels = 0
        if occluder_mask is not None and occluder_mask.getbbox():
            occ = occluder_mask.convert("L").point(lambda v: 255 if v >= 128 else 0)
            occ_arr = np.asarray(occ, dtype=np.uint8) > 0
            occluder_pixels = int(occ_arr.sum())
            if occluder_pixels > 0:
                locked = Image.composite(src, locked, occ)

        # Step 4: Match film grain / sensor noise inside edit_region to source outside
        inside_bool = ~outside_bool
        if occluder_mask is not None and occluder_mask.getbbox():
            occ_bool = np.asarray(occluder_mask.convert("L"), dtype=np.uint8) > 127
            inside_bool = np.logical_and(inside_bool, ~occ_bool)

        src_noise = self._estimate_noise_std(src, outside_bool)
        edit_noise = self._estimate_noise_std(locked, inside_bool)
        grain_added = 0.0
        if src_noise > edit_noise + 0.35 and inside_bool.any():
            delta_sigma = min(6.0, float(np.sqrt(max(0.0, src_noise**2 - edit_noise**2))))
            rng = np.random.default_rng(seed=42)
            grain = rng.normal(0.0, delta_sigma, size=src_arr.shape[:2]).astype(np.float32)
            out_arr = np.asarray(locked, dtype=np.float32)
            for c in range(3):
                plane = out_arr[..., c]
                plane[inside_bool] = np.clip(plane[inside_bool] + grain[inside_bool], 0.0, 255.0)
                out_arr[..., c] = plane
            # Re-assert hard pixel lock outside edit_region
            final_arr = out_arr.astype(np.uint8)
            final_arr[outside_bool] = src_arr[outside_bool]
            locked = Image.fromarray(final_arr, "RGB")
            grain_added = round(delta_sigma, 3)

        return CompositeOutput(
            image=locked,
            alignment=alignment,
            realigned=was_realigned,
            occluder_pixels_restored=occluder_pixels,
            grain_sigma_added=grain_added,
        )
