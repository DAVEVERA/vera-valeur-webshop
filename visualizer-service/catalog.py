from __future__ import annotations

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Optional

from PIL import Image, ImageDraw, ImageOps


_DEFAULT_ASSETS_DIR = Path(__file__).resolve().parent / "assets" / "products"


@dataclass(frozen=True)
class ProductSpec:
    sku: str
    name: str
    category: str  # vazen | schalen | boeketten
    variant: str
    height_cm: float
    width_cm: float
    depth_cm: float
    primary_color_hex: str
    material: str


# Fallback table if manifest.json is not present
DEFAULT_PRODUCTS: dict[str, ProductSpec] = {
    "facetvaas-roze": ProductSpec("facetvaas-roze", "Facetvaas", "vazen", "roze", 34.0, 13.0, 13.0, "#E6B5AE", "keramiek"),
    "facetvaas-saliegroen": ProductSpec("facetvaas-saliegroen", "Facetvaas", "vazen", "saliegroen", 34.0, 13.0, 13.0, "#B6C3AC", "keramiek"),
    "facetvaas-terracotta": ProductSpec("facetvaas-terracotta", "Facetvaas", "vazen", "terracotta", 34.0, 13.0, 13.0, "#D89B7C", "keramiek"),
    "pioenen-roze-facetvaas": ProductSpec("pioenen-roze-facetvaas", "Pioenen in vaas", "boeketten", "roze facetvaas", 62.0, 46.0, 46.0, "#E6B5AE", "zijdebloemen in keramiekvaas"),
    "orchidee-creme-vaas": ProductSpec("orchidee-creme-vaas", "Orchidee in vaas", "boeketten", "crème vaas", 55.0, 40.0, 40.0, "#EDE3D6", "zijde-orchidee in keramiekvaas"),
    "plateau-creme": ProductSpec("plateau-creme", "Plateau", "schalen", "crème", 5.0, 34.0, 22.0, "#EDE3D6", "keramiek"),
}


@lru_cache(maxsize=8)
def _load_manifest(assets_dir_str: str) -> tuple[dict[str, dict], dict[str, str]]:
    manifest_path = Path(assets_dir_str) / "manifest.json"
    if not manifest_path.is_file():
        return {}, {}
    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
        return data.get("products", {}), data.get("aliases", {})
    except Exception:
        return {}, {}


_EXTRA_SKU_ALIASES: dict[str, str] = {
    "vv-boeket-pioen-roz": "vv-boeket-pioenen-roz",
    "vv-boeket-pioen-sal": "vv-boeket-pioenen-sal",
    "vv-boeket-pioen-ged": "vv-boeket-pioenen-ged",
}


def _resolve_key(sku: str, assets_dir: Optional[Path] = None) -> tuple[str, Optional[dict]]:
    base = assets_dir if assets_dir is not None else _DEFAULT_ASSETS_DIR
    products, aliases = _load_manifest(str(base.resolve()))
    key = sku.strip().lower()
    if key in _EXTRA_SKU_ALIASES:
        key = _EXTRA_SKU_ALIASES[key]
    if key in aliases:
        key = aliases[key]
    if key in products:
        return key, products[key]
    return key, None


def resolve_product(sku: str, assets_dir: Optional[Path] = None) -> ProductSpec:
    key, entry = _resolve_key(sku, assets_dir)
    if entry is not None:
        return ProductSpec(
            sku=entry["sku"],
            name=entry["name"],
            category=entry["category"],
            variant=entry.get("variant", ""),
            height_cm=float(entry.get("height_cm", 40.0)),
            width_cm=float(entry.get("width_cm", 24.0)),
            depth_cm=float(entry.get("depth_cm", 24.0)),
            primary_color_hex=entry.get("primary_color_hex", "#D8C8B4"),
            material=entry.get("material", "keramiek"),
        )
    if key in DEFAULT_PRODUCTS:
        return DEFAULT_PRODUCTS[key]
    return ProductSpec(
        sku=sku,
        name=sku.replace("-", " ").title(),
        category="vazen",
        variant="atelier",
        height_cm=38.0,
        width_cm=24.0,
        depth_cm=24.0,
        primary_color_hex="#C8A992",
        material="keramiek",
    )


def _make_macro_crop(img: Image.Image) -> Image.Image:
    """Create a crisp 512x512 detail macro crop from the center of a real product photo."""
    w, h = img.size
    crop_side = max(128, round(min(w, h) * 0.45))
    cx, cy = w // 2, h // 2
    box = (
        max(0, cx - crop_side // 2),
        max(0, cy - crop_side // 2),
        min(w, cx + crop_side // 2),
        min(h, cy + crop_side // 2),
    )
    return img.crop(box).resize((512, 512), Image.Resampling.LANCZOS)


def _find_real_images(sku: str, assets_dir: Path) -> list[Image.Image]:
    key, entry = _resolve_key(sku, assets_dir)
    paths: list[Path] = []
    if entry and entry.get("images"):
        for rel in entry["images"]:
            p = assets_dir / rel
            if p.is_file():
                paths.append(p)
    if not paths:
        sku_dir = assets_dir / key
        if sku_dir.is_dir():
            for ext in ("*.webp", "*.png", "*.jpg", "*.jpeg"):
                paths.extend(sorted(sku_dir.glob(ext)))
    loaded: list[Image.Image] = []
    for p in paths[:4]:
        try:
            with Image.open(p) as im:
                loaded.append(ImageOps.exif_transpose(im).convert("RGB"))
        except Exception:
            continue
    return loaded


def load_reference_pack(sku: str, assets_dir: Optional[Path] = None) -> list[Image.Image]:
    """Load the 5 product reference images (3 angles, front variant, macro).

    Uses REAL bundled product photographs from `assets/products/` whenever available,
    synthesizing a clean macro detail crop from the real photo for slot 5.
    Falls back to studio placeholder silhouettes only if no real photo exists on disk.
    """
    base = assets_dir if assets_dir is not None else _DEFAULT_ASSETS_DIR
    real_imgs = _find_real_images(sku, base)

    # If custom assets_dir didn't contain it, also try default bundled assets dir
    if not real_imgs and base.resolve() != _DEFAULT_ASSETS_DIR.resolve():
        real_imgs = _find_real_images(sku, _DEFAULT_ASSETS_DIR)

    if real_imgs:
        primary = real_imgs[0]
        angle1 = real_imgs[0]
        angle2 = real_imgs[1] if len(real_imgs) >= 2 else primary.copy()
        angle3 = real_imgs[2] if len(real_imgs) >= 3 else ImageOps.mirror(primary)
        front_variant = real_imgs[3] if len(real_imgs) >= 4 else primary.copy()
        macro = _make_macro_crop(primary)
        return [angle1, angle2, angle3, front_variant, macro]

    spec = resolve_product(sku, base)
    return [_synthesize_reference_image(spec, idx) for idx in range(5)]


def load_reference_pack_multi(skus: list[str], assets_dir: Optional[Path] = None) -> list[Image.Image]:
    """Build the 5 product reference images for 1 to 3 combined SKUs.

    - 1 SKU: standard 5-image pack for that SKU.
    - 2 SKUs: [sku1_img1, sku1_img2, sku2_img1, sku2_img2, sku1_macro].
    - 3 SKUs: [sku1_img1, sku2_img1, sku3_img1, sku1_img2, sku1_macro].
    """
    cleaned = [s for s in skus if s and s.strip()][:3]
    if not cleaned:
        return load_reference_pack("facetvaas-roze", assets_dir)
    if len(cleaned) == 1:
        return load_reference_pack(cleaned[0], assets_dir)

    packs = [load_reference_pack(s, assets_dir) for s in cleaned]
    if len(packs) == 2:
        return [packs[0][0], packs[0][1], packs[1][0], packs[1][1], packs[0][4]]
    return [packs[0][0], packs[1][0], packs[2][0], packs[0][1], packs[0][4]]


def _synthesize_reference_image(spec: ProductSpec, angle_index: int) -> Image.Image:
    size = (512, 512)
    img = Image.new("RGB", size, (252, 251, 249))
    draw = ImageDraw.Draw(img)
    hex_val = spec.primary_color_hex.lstrip("#")
    rgb = tuple(int(hex_val[i : i + 2], 16) for i in (0, 2, 4))
    dark = tuple(max(0, int(c * 0.72)) for c in rgb)

    if angle_index == 4:
        draw.rectangle((48, 48, 464, 464), fill=rgb, outline=dark, width=4)
        for y in range(64, 448, 24):
            draw.line((56, y, 456, y), fill=dark, width=2)
    else:
        offset_x = (angle_index - 1) * 14
        if spec.category == "schalen":
            draw.ellipse((110 + offset_x, 220, 402 + offset_x, 340), fill=rgb, outline=dark, width=4)
            draw.rectangle((190 + offset_x, 330, 322 + offset_x, 385), fill=dark)
        else:
            draw.rounded_rectangle((176 + offset_x, 190, 336 + offset_x, 420), radius=36, fill=rgb, outline=dark, width=4)
            if spec.category == "boeketten":
                for cx, cy, r in ((210, 150, 42), (256, 120, 48), (304, 154, 40)):
                    draw.ellipse((cx - r + offset_x, cy - r, cx + r + offset_x, cy + r), fill=(214, 126, 138), outline=(120, 72, 78), width=2)
    return img
