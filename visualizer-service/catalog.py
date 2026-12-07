from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Optional
from PIL import Image, ImageDraw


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


# Vera & Valeur 9 core products (27 variants mapped by SKU prefix or exact SKU)
DEFAULT_PRODUCTS: dict[str, ProductSpec] = {
    # Vazen
    "facetvaas-roze": ProductSpec("facetvaas-roze", "Facetvaas", "vazen", "roze", 28.0, 18.0, 18.0, "#D8A7A7", "keramiek"),
    "facetvaas-saliegroen": ProductSpec("facetvaas-saliegroen", "Facetvaas", "vazen", "saliegroen", 28.0, 18.0, 18.0, "#9BAE9B", "keramiek"),
    "facetvaas-terracotta": ProductSpec("facetvaas-terracotta", "Facetvaas", "vazen", "terracotta", 28.0, 18.0, 18.0, "#B86B4B", "keramiek"),
    "gedraaide-keramiekvaas-terracotta": ProductSpec("gedraaide-keramiekvaas-terracotta", "Gedraaide keramiekvaas", "vazen", "terracotta", 32.0, 20.0, 20.0, "#B5674A", "keramiek"),
    "gedraaide-keramiekvaas-lila": ProductSpec("gedraaide-keramiekvaas-lila", "Gedraaide keramiekvaas", "vazen", "lila", 32.0, 20.0, 20.0, "#B8A6C4", "keramiek"),
    "gedraaide-keramiekvaas-delfts-blauw": ProductSpec("gedraaide-keramiekvaas-delfts-blauw", "Gedraaide keramiekvaas", "vazen", "delfts blauw", 32.0, 20.0, 20.0, "#3E5C8A", "keramiek"),
    "geribbelde-cremevaas-creme": ProductSpec("geribbelde-cremevaas-creme", "Geribbelde crèmevaas", "vazen", "crème", 30.0, 19.0, 19.0, "#EAE3D5", "keramiek"),
    "geribbelde-cremevaas-zand": ProductSpec("geribbelde-cremevaas-zand", "Geribbelde crèmevaas", "vazen", "zand", 30.0, 19.0, 19.0, "#D6C6AE", "keramiek"),
    "geribbelde-cremevaas-ivoor": ProductSpec("geribbelde-cremevaas-ivoor", "Geribbelde crèmevaas", "vazen", "ivoor", 30.0, 19.0, 19.0, "#F3EFE6", "keramiek"),
    # Schalen
    "geometrische-schaal-lila": ProductSpec("geometrische-schaal-lila", "Geometrische schaal", "schalen", "lila", 12.0, 28.0, 28.0, "#BAA7C7", "keramiek"),
    "geometrische-schaal-roze": ProductSpec("geometrische-schaal-roze", "Geometrische schaal", "schalen", "roze", 12.0, 28.0, 28.0, "#DBA8AC", "keramiek"),
    "geometrische-schaal-groen-goudlijn": ProductSpec("geometrische-schaal-groen-goudlijn", "Geometrische schaal", "schalen", "groen met goudlijn", 12.0, 28.0, 28.0, "#6E8570", "keramiek met goudaccent"),
    "voetschaal-terracotta-messing": ProductSpec("voetschaal-terracotta-messing", "Voetschaal", "schalen", "terracotta met messing voet", 18.0, 26.0, 26.0, "#B86B4B", "keramiek en messing"),
    "voetschaal-beige-travertijn": ProductSpec("voetschaal-beige-travertijn", "Voetschaal", "schalen", "beige travertijn", 18.0, 26.0, 26.0, "#D8CCB8", "travertijn"),
    "voetschaal-warm-klei": ProductSpec("voetschaal-warm-klei", "Voetschaal", "schalen", "warm klei", 18.0, 26.0, 26.0, "#A97D63", "keramiek"),
    "plateau-roze": ProductSpec("plateau-roze", "Plateau", "schalen", "roze", 4.0, 34.0, 22.0, "#DCACB0", "keramiek"),
    "plateau-terracotta": ProductSpec("plateau-terracotta", "Plateau", "schalen", "terracotta", 4.0, 34.0, 22.0, "#B86B4B", "keramiek"),
    "plateau-creme": ProductSpec("plateau-creme", "Plateau", "schalen", "crème", 4.0, 34.0, 22.0, "#EBE4D8", "keramiek"),
    # Boeketten in vaas
    "pioenen-roze-facetvaas": ProductSpec("pioenen-roze-facetvaas", "Pioenen in vaas", "boeketten", "roze facetvaas", 48.0, 34.0, 34.0, "#D99AA5", "zijdebloemen in keramiekvaas"),
    "pioenen-saliegroen-facetvaas": ProductSpec("pioenen-saliegroen-facetvaas", "Pioenen in vaas", "boeketten", "saliegroen facetvaas", 48.0, 34.0, 34.0, "#9BAE9B", "zijdebloemen in keramiekvaas"),
    "pioenen-saliegroene-gedraaide-vaas": ProductSpec("pioenen-saliegroene-gedraaide-vaas", "Pioenen in vaas", "boeketten", "saliegroene gedraaide vaas", 50.0, 36.0, 36.0, "#8DA18D", "zijdebloemen in keramiekvaas"),
    "klaprozen-ranonkels-terracotta-facetvaas": ProductSpec("klaprozen-ranonkels-terracotta-facetvaas", "Klaprozen en ranonkels", "boeketten", "terracotta facetvaas", 52.0, 36.0, 36.0, "#C45B43", "zijdebloemen in keramiekvaas"),
    "klaprozen-ranonkels-terracotta-gedraaide-vaas": ProductSpec("klaprozen-ranonkels-terracotta-gedraaide-vaas", "Klaprozen en ranonkels", "boeketten", "terracotta gedraaide vaas", 54.0, 38.0, 38.0, "#B85942", "zijdebloemen in keramiekvaas"),
    "klaprozen-ranonkels-creme-vaas": ProductSpec("klaprozen-ranonkels-creme-vaas", "Klaprozen en ranonkels", "boeketten", "crème vaas", 52.0, 36.0, 36.0, "#EAE3D5", "zijdebloemen in keramiekvaas"),
    "orchidee-creme-vaas": ProductSpec("orchidee-creme-vaas", "Orchidee in vaas", "boeketten", "crème vaas", 58.0, 30.0, 30.0, "#EFEAE0", "zijde-orchidee in keramiekvaas"),
    "orchidee-glazen-vaas": ProductSpec("orchidee-glazen-vaas", "Orchidee in vaas", "boeketten", "glazen vaas", 58.0, 30.0, 30.0, "#DCE6E8", "zijde-orchidee in glazen vaas"),
    "orchidee-keramiek": ProductSpec("orchidee-keramiek", "Orchidee in vaas", "boeketten", "keramiek", 56.0, 30.0, 30.0, "#D3C6B4", "zijde-orchidee in keramiek"),
}


def resolve_product(sku: str) -> ProductSpec:
    normalized = sku.strip().lower()
    if normalized in DEFAULT_PRODUCTS:
        return DEFAULT_PRODUCTS[normalized]
    # Fallback for custom/unknown SKU strings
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


def load_reference_pack(sku: str, assets_dir: Optional[Path] = None) -> list[Image.Image]:
    """Load the 5 product reference images (3 angles on white, front variant, macro).

    When physical asset files are not present on disk (e.g. during CI/tests),
    synthesizes clean neutral-white studio placeholder images with product color cues
    so Gemini always receives the exact 5-product-image sequence (6 total with room).
    """
    spec = resolve_product(sku)
    filenames = [
        "angle_front_white.png",
        "angle_three_quarter_white.png",
        "angle_side_white.png",
        "variant_front.png",
        "material_macro.png",
    ]
    loaded: list[Image.Image] = []
    sku_dir = (assets_dir / spec.sku) if assets_dir else None

    for idx, fname in enumerate(filenames):
        if sku_dir and (sku_dir / fname).is_file():
            with Image.open(sku_dir / fname) as img:
                loaded.append(img.convert("RGB"))
        else:
            loaded.append(_synthesize_reference_image(spec, idx))
    return loaded


def _synthesize_reference_image(spec: ProductSpec, angle_index: int) -> Image.Image:
    size = (512, 512)
    img = Image.new("RGB", size, (252, 251, 249))
    draw = ImageDraw.Draw(img)
    hex_val = spec.primary_color_hex.lstrip("#")
    rgb = tuple(int(hex_val[i : i + 2], 16) for i in (0, 2, 4))
    dark = tuple(max(0, int(c * 0.72)) for c in rgb)

    if angle_index == 4:
        # Macro texture tile
        draw.rectangle((48, 48, 464, 464), fill=rgb, outline=dark, width=4)
        for y in range(64, 448, 24):
            draw.line((56, y, 456, y), fill=dark, width=2)
    else:
        # Studio object silhouette on white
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
