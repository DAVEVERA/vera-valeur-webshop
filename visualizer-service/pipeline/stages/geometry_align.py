"""Cross-correlation geometric alignment (zoom, dx, dy) between Gemini output and source room.

Ported from MRSVISION src/AI/geometry_align.py and adapted so the placement/edit plane
is masked out during correlation, ensuring only the unchanged room architecture drives alignment.
"""
from __future__ import annotations

from typing import Optional

import numpy as np
from PIL import Image, ImageFilter

MAX_SHIFT = 0.08
EDGE_MARGIN = 0.025
TOLERANCE = 0.005
MIN_FIT = 0.5
MIN_GAIN = 0.12
REFINE_ABOVE = 1.001
REFINE_GAIN = 0.06
REFINE_SLACK = 0.01


def _structure(img: Image.Image, size: tuple[int, int]) -> np.ndarray:
    gray = img.convert("L").resize(size, Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
    a = np.asarray(gray, dtype=np.float64)
    gx = np.zeros_like(a)
    gy = np.zeros_like(a)
    gx[:, 1:-1] = a[:, 2:] - a[:, :-2]
    gy[1:-1, :] = a[2:, :] - a[:-2, :]
    return np.hypot(gx, gy)


def _zoom(arr: np.ndarray, z: float) -> np.ndarray:
    h, w = arr.shape
    cx, cy = w / 2, h / 2
    coeffs = (1 / z, 0, cx - cx / z, 0, 1 / z, cy - cy / z)
    image = Image.fromarray(arr.astype(np.float32))
    warped = image.transform((w, h), Image.Transform.AFFINE, coeffs, resample=Image.Resampling.BILINEAR)
    return np.asarray(warped, dtype=np.float64)


class _Level:
    def __init__(
        self,
        source: Image.Image,
        output: Image.Image,
        placement_mask: Optional[Image.Image],
        side: int,
    ):
        scale = side / max(source.size)
        size = (max(16, round(source.width * scale)), max(16, round(source.height * scale)))
        a = _structure(source, size)
        if output.size != source.size:
            output = output.resize(source.size, Image.Resampling.LANCZOS)
        self.b = _structure(output, size)
        h, w = a.shape
        mask = np.ones((h, w))
        if placement_mask is not None:
            grow = max(3, (side // 64) | 1)
            covered = (
                np.asarray(
                    placement_mask.convert("L")
                    .resize(size, Image.Resampling.NEAREST)
                    .filter(ImageFilter.MaxFilter(grow))
                )
                > 0
            )
            mask[covered] = 0
        edge_y, edge_x = max(2, round(EDGE_MARGIN * h)), max(2, round(EDGE_MARGIN * w))
        mask[:edge_y, :] = mask[-edge_y:, :] = 0
        mask[:, :edge_x] = mask[:, -edge_x:] = 0
        self.h, self.w, self.n = h, w, mask.sum()
        centred = (a - (a * mask).sum() / max(self.n, 1)) * mask
        self.energy = (centred * centred).sum()
        self.shape = (2 * h, 2 * w)
        self.fa = np.conj(np.fft.rfft2(centred, self.shape))
        self.fm = np.conj(np.fft.rfft2(mask, self.shape))
        dy, dx = round(MAX_SHIFT * h), round(MAX_SHIFT * w)
        self.ys = np.r_[0 : dy + 1, self.shape[0] - dy : self.shape[0]]
        self.xs = np.r_[0 : dx + 1, self.shape[1] - dx : self.shape[1]]

    def _corr(self, f_conj: np.ndarray, fb: np.ndarray) -> np.ndarray:
        return np.fft.irfft2(f_conj * fb, self.shape)[np.ix_(self.ys, self.xs)]

    def score_map(self, z: float) -> np.ndarray:
        bz = _zoom(self.b, z)
        fb = np.fft.rfft2(bz, self.shape)
        num = self._corr(self.fa, fb)
        s1 = self._corr(self.fm, fb)
        s2 = self._corr(self.fm, np.fft.rfft2(bz * bz, self.shape))
        var = np.maximum(s2 - s1 * s1 / max(self.n, 1), 1e-9)
        return num / np.sqrt(max(self.energy, 1e-9) * var)

    def best(self, z: float) -> tuple[float, float, float]:
        scores = self.score_map(z)
        k = np.unravel_index(np.argmax(scores), scores.shape)
        dy, dx = int(self.ys[k[0]]), int(self.xs[k[1]])
        dy = dy - self.shape[0] if dy > self.shape[0] // 2 else dy
        dx = dx - self.shape[1] if dx > self.shape[1] // 2 else dx
        return float(scores[k]), dx / self.w, dy / self.h

    def identity(self) -> float:
        return float(self.score_map(1.0)[0, 0])


def _search(level: _Level, zooms) -> tuple[float, float, float, float]:
    best = (-2.0, 1.0, 0.0, 0.0)
    for z in zooms:
        score, dx, dy = level.best(float(z))
        if score > best[0]:
            best = (score, float(z), dx, dy)
    return best


def _result(level: _Level, fit: float, z: float, dx: float, dy: float) -> dict:
    identity = level.identity()
    if identity >= fit - 1e-6:
        fit, z, dx, dy = identity, 1.0, 0.0, 0.0
    return {
        "zoom": round(z, 5),
        "dx": round(dx, 5),
        "dy": round(dy, 5),
        "fit": round(fit, 4),
        "identity": round(identity, 4),
    }


def measure(
    source: Image.Image,
    output: Image.Image,
    placement_mask: Optional[Image.Image] = None,
    refine_above: Optional[float] = None,
) -> dict:
    source_l = source.convert("L")
    output_l = output.convert("L").resize(source_l.size, Image.Resampling.LANCZOS)
    coarse = _Level(source_l, output_l, placement_mask, 128)
    zooms = np.append(np.exp(np.linspace(np.log(0.80), np.log(1.25), 46)), 1.0)
    _, z, _, _ = _search(coarse, zooms)
    middle = _Level(source_l, output_l, placement_mask, 256)
    fit, z, dx, dy = _search(middle, np.append(z * np.exp(np.linspace(-0.012, 0.012, 7)), 1.0))
    if refine_above is not None:
        result = _result(middle, fit, z, dx, dy)
        if (
            result["zoom"] <= refine_above
            or result["fit"] - result["identity"] < REFINE_GAIN
            or overflow(result) > TOLERANCE + REFINE_SLACK
        ):
            return {**result, "level": 256}
    fine = _Level(source_l, output_l, placement_mask, 512)
    fit, z, dx, dy = _search(fine, np.append(z * np.exp(np.linspace(-0.004, 0.004, 5)), 1.0))
    return {**_result(fine, fit, z, dx, dy), "level": 512}


def aligned(geometry: dict) -> bool:
    return (
        abs(geometry["zoom"] - 1.0) <= TOLERANCE
        and abs(geometry["dx"]) <= TOLERANCE
        and abs(geometry["dy"]) <= TOLERANCE
    )


def correctable(geometry: dict) -> bool:
    return (
        geometry["zoom"] > 1.0 + TOLERANCE
        and overflow(geometry) <= TOLERANCE
        and geometry["fit"] >= MIN_FIT
        and geometry["fit"] - geometry["identity"] >= MIN_GAIN
    )


def source_box(geometry: dict) -> tuple[float, float, float, float]:
    z, dx, dy = geometry["zoom"], geometry["dx"], geometry["dy"]
    return (
        0.5 + (dx - 0.5) / z,
        0.5 + (dy - 0.5) / z,
        0.5 + (dx + 0.5) / z,
        0.5 + (dy + 0.5) / z,
    )


def overflow(geometry: dict) -> float:
    left, top, right, bottom = source_box(geometry)
    return max(0.0, -left, -top, right - 1.0, bottom - 1.0)


def realign(output: Image.Image, geometry: dict, size: tuple[int, int]) -> Image.Image:
    left, top, right, bottom = (min(1.0, max(0.0, v)) for v in source_box(geometry))
    w, h = output.size
    box = (left * w, top * h, right * w, bottom * h)
    return output.convert("RGB").resize(size, Image.Resampling.LANCZOS, box=box)
