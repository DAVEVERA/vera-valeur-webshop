from __future__ import annotations

from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from typing import Optional, Protocol

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from catalog import load_reference_pack, load_reference_pack_multi, resolve_product
from models import QualityOption, SceneJson, SceneSurface


MAGENTA = (255, 0, 255)


@dataclass
class RenderOutput:
    image: Image.Image
    provider: str
    model: str
    quality: QualityOption
    prompt: str
    reference_image_count: int
    safety_retried: bool = False


class RendererPort(Protocol):
    name: str

    def render(
        self,
        room_image: Image.Image,
        scene: SceneJson,
        surface: SceneSurface,
        anchor: list[float],
        edit_region: list[float],
        skus: list[str],
        px_per_cm: float,
        quality: QualityOption = "1K",
        object_box: Optional[list[float]] = None,
        retry_smaller: bool = False,
    ) -> RenderOutput:
        ...


def draw_magenta_edit_border(room_image: Image.Image, edit_region: list[float]) -> Image.Image:
    """Draw a thin 1px magenta (#FF00FF) guide border around edit_region on a full uncropped copy of the room."""
    annotated = room_image.convert("RGB").copy()
    w, h = annotated.size
    x1 = max(0, min(w - 1, round(edit_region[0] * w)))
    y1 = max(0, min(h - 1, round(edit_region[1] * h)))
    x2 = max(x1 + 1, min(w - 1, round(edit_region[2] * w)))
    y2 = max(y1 + 1, min(h - 1, round(edit_region[3] * h)))
    ImageDraw.Draw(annotated).rectangle((x1, y1, x2, y2), outline=MAGENTA, width=1)
    return annotated


def build_gemini_prompt(
    scene: SceneJson,
    surface: SceneSurface,
    anchor: list[float],
    edit_region: list[float],
    skus: list[str],
    px_per_cm: float,
    quality: QualityOption,
    object_box: Optional[list[float]] = None,
    retry_smaller: bool = False,
) -> str:
    """Build a strict photorealistic placement prompt directly from scene.json."""
    specs = [resolve_product(s) for s in skus] or [resolve_product("facetvaas-roze")]
    target_box = object_box or edit_region
    box_h_pct = max(1.0, (target_box[3] - target_box[1]) * 100.0)
    surf_w_norm = max(0.05, max(p[0] for p in surface.polygon) - min(p[0] for p in surface.polygon))
    obj_vs_surface_pct = min(95.0, max(3.0, ((target_box[2] - target_box[0]) / surf_w_norm) * 100.0))

    product_lines = "\n".join(
        f"- {p.name} ({p.variant}), category: {p.category}, material: {p.material}, exact height: {p.height_cm:.1f} cm "
        f"(~{round(p.height_cm * px_per_cm)} px), width: {p.width_cm:.1f} cm (~{round(p.width_cm * px_per_cm)} px), "
        f"depth: {p.depth_cm:.1f} cm, color reference: {p.primary_color_hex}"
        for p in specs
    )
    all_vases = all(p.category == "vazen" for p in specs)
    empty_vase_rule = (
        "\n- EMPTY VASE ONLY (MANDATORY): Render ONLY the empty vase itself — do NOT add any flowers, stems, branches, or foliage. If any reference image hints at stems, completely omit them and show a clean, empty vase rim."
        if all_vases
        else ""
    )
    multi_note = (
        f"- STYLED ENSEMBLE ({len(specs)} PIECES): Arrange ALL {len(specs)} listed pieces together naturally as a cohesive luxury grouping on the {surface.label} inside the magenta rectangle with realistic spacing, slight depth staggering, and shared contact shadows."
        if len(specs) > 1
        else "- Reproduce the exact vase shape, glaze/texture, proportions, and details from Images 2–6. Never substitute a generic vase or invent extra elements."
    )
    retry_banner = (
        "CRITICAL SCALE CORRECTION — PREVIOUS ATTEMPT WAS TOO LARGE:\n"
        "Render the product STRICTLY inside the exact height and width of the small magenta rectangle. "
        "It MUST NOT exceed the top edge of the magenta rectangle.\n\n"
        if retry_smaller
        else ""
    )
    lighting = scene.lighting
    camera = scene.camera
    return f"""
{retry_banner}TASK: Ultra-Photorealistic Luxury Interior Product Placement for Vera & Valeur.
You are editing Image 1 (an existing real interior photograph) to physically place the exact luxury ceramic/floral piece(s) shown in Images 2–6 onto the {surface.label}.

REFERENCE IMAGES (6 total, in strict order):
1. Full uncropped target room photograph with a thin 1px magenta (#FF00FF) target rectangle marking the EXACT physical height and width of the product.
2. Real product photo (reference 1).
3. Real product photo (reference 2).
4. Real product photo (reference 3).
5. Real product front variant reference.
6. Close-up macro texture & material reference of the real product.

PRODUCT SPECIFICATION (MATCH IMAGES 2–6 FAITHFULLY):
{product_lines}
{multi_note}{empty_vase_rule}

STRICT PHYSICAL SCALE & BOUNDING BOX (NON-NEGOTIABLE):
- Surface: {surface.label} ({surface.type}), estimated {surface.estimated_width_cm:.0f} x {surface.estimated_depth_cm:.0f} cm.
- Relative proportions: object width is ~{obj_vs_surface_pct:.1f}% of the {surface.label} width; object height is ~{box_h_pct:.1f}% of the full image height.
- Contact anchor (normalized): [{anchor[0]:.3f}, {anchor[1]:.3f}]; exact target magenta box: {target_box}.
- Scale factor at anchor: {px_per_cm:.2f} px/cm.
- The product MUST fit STRICTLY inside the magenta target rectangle — its base sits on the bottom edge of the magenta box and its highest point MUST NOT exceed the top edge of the magenta box. NEVER enlarge the product.
- Camera perspective: eye height {camera.eye_height_cm:.0f} cm, pitch {camera.pitch_deg:.1f} deg, FOV {camera.fov_deg:.0f} deg.

PHOTOREALISTIC LIGHTING, SHADOWS & REFLECTIONS (FROM SCENE ANALYSIS):
- Key light direction: {lighting.key_direction}
- Color temperature: {lighting.key_kelvin}K (white balance cast: {lighting.white_balance_cast})
- Shadow direction: {lighting.shadow_direction_deg:.1f} degrees
- Light softness: {lighting.softness:.2f}, ambient ratio: {lighting.ambient_ratio:.2f}
- Render a tight dark ambient-occlusion contact shadow directly under the base where it touches the {surface.label}, plus a subtle soft directional cast shadow at {lighting.shadow_direction_deg:.1f} degrees.
- Match the room's {lighting.key_kelvin}K light on the ceramic/glass/petals and subtle reflections on polished surfaces.

HARD PRESERVATION & FRAMING RULES:
- PRESERVE THE EXACT ASPECT RATIO, FRAMING, ZOOM, CAMERA ANGLE, AND EXPOSURE OF IMAGE 1. Do NOT crop, zoom, pan, or re-frame the room.
- ONLY place the product inside the magenta rectangle (with its subtle contact shadow right beneath it). Keep the rest of the room 100% identical.
- COMPLETELY REMOVE the thin magenta border (#FF00FF) in the output image — ZERO magenta outline pixels or pink border tint may remain.
- Do NOT alter any people, faces, walls, floors, windows, or furniture outside the placement.
- Match lens sharpness and camera grain of Image 1 so it looks 100% captured in-camera.
- Output format: PNG ({quality} resolution), single seamless photograph.
""".strip()


class GeminiFlashImageRenderer:
    """Phase 3 renderer using Gemini 3.1 Flash Image via direct Google GenAI API."""

    name = "gemini-3.1-flash-image"

    def __init__(
        self,
        api_key: str,
        *,
        model: str = "gemini-3.1-flash-image-preview",
        assets_dir: Optional[Path] = None,
        thinking_level: str = "medium",
        safety_retry_tolerance: int = 5,
    ) -> None:
        self.api_key = api_key
        self.model = model
        self.assets_dir = assets_dir
        self.thinking_level = thinking_level
        self.safety_retry_tolerance = safety_retry_tolerance

    @staticmethod
    def _pil_to_part(img: Image.Image, mime: str = "image/png"):
        from google.genai import types

        buf = BytesIO()
        fmt = "PNG" if mime == "image/png" else "JPEG"
        img.convert("RGB").save(buf, format=fmt)
        return types.Part(inline_data=types.Blob(data=buf.getvalue(), mime_type=mime))

    @staticmethod
    def _extract_png(response) -> Image.Image:
        if getattr(response, "prompt_feedback", None):
            block = getattr(response.prompt_feedback, "block_reason", None)
            if block:
                raise PermissionError(f"SAFETY_BLOCK: {block}")

        candidates = getattr(response, "candidates", None) or []
        if not candidates or not candidates[0].content:
            raise RuntimeError("Gemini returned no candidate image.")

        finish_reason = str(getattr(candidates[0], "finish_reason", "") or "")
        if "SAFETY" in finish_reason.upper():
            raise PermissionError(f"SAFETY_BLOCK: {finish_reason}")

        for part in candidates[0].content.parts or []:
            inline = getattr(part, "inline_data", None)
            if inline and inline.data:
                data = inline.data
                if isinstance(data, str):
                    import base64

                    data = base64.b64decode(data)
                return Image.open(BytesIO(data)).convert("RGB")
        raise RuntimeError("Gemini returned no inline image part.")

    def _call_gemini(
        self,
        contents: list,
        *,
        quality: QualityOption,
        safety_tolerance: Optional[int] = None,
    ) -> Image.Image:
        from google import genai
        from google.genai import types

        client = genai.Client(
            api_key=self.api_key,
            http_options=types.HttpOptions(api_version="v1beta"),
        )
        config_kwargs: dict = {
            "response_modalities": ["IMAGE"],
            "candidate_count": 1,
        }
        # Map 1K/2K image size & thinking_level=medium when supported by installed SDK version
        try:
            config_kwargs["image_config"] = types.ImageConfig(
                image_size=quality,
            )
        except Exception:
            pass

        try:
            config_kwargs["thinking_config"] = types.ThinkingConfig(
                thinking_level=self.thinking_level,
            )
        except Exception:
            pass

        if safety_tolerance is not None and safety_tolerance >= 5:
            try:
                config_kwargs["safety_settings"] = [
                    types.SafetySetting(
                        category=cat,
                        threshold=types.HarmBlockThreshold.BLOCK_ONLY_HIGH,
                    )
                    for cat in (
                        types.HarmCategory.HARM_CATEGORY_HARASSMENT,
                        types.HarmCategory.HARM_CATEGORY_HATE_SPEECH,
                        types.HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
                        types.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                    )
                ]
            except Exception:
                pass

        try:
            response = client.models.generate_content(
                model=self.model,
                contents=contents,
                config=types.GenerateContentConfig(**config_kwargs),
            )
        except Exception as exc:
            if "thinking" in str(exc).lower() and "thinking_config" in config_kwargs:
                config_kwargs.pop("thinking_config", None)
                response = client.models.generate_content(
                    model=self.model,
                    contents=contents,
                    config=types.GenerateContentConfig(**config_kwargs),
                )
            else:
                raise
        return self._extract_png(response)

    def render(
        self,
        room_image: Image.Image,
        scene: SceneJson,
        surface: SceneSurface,
        anchor: list[float],
        edit_region: list[float],
        skus: list[str],
        px_per_cm: float,
        quality: QualityOption = "1K",
        object_box: Optional[list[float]] = None,
        retry_smaller: bool = False,
    ) -> RenderOutput:
        # Draw thin 1px magenta target rectangle strictly around exact physical object_box
        target_box = object_box or edit_region
        bordered_room = draw_magenta_edit_border(room_image, target_box)
        ref_pack = load_reference_pack_multi(skus, self.assets_dir)
        assert len(ref_pack) == 5, "Product reference pack must contain exactly 5 images."
        six_images = [bordered_room, *ref_pack]

        prompt = build_gemini_prompt(
            scene,
            surface,
            anchor,
            edit_region,
            skus,
            px_per_cm,
            quality,
            object_box=target_box,
            retry_smaller=retry_smaller,
        )
        contents = [self._pil_to_part(img, "image/png") for img in six_images] + [prompt]

        safety_retried = False
        try:
            rendered = self._call_gemini(contents, quality=quality)
        except PermissionError:
            # Max 1 retry on safety with safety_tolerance=5
            safety_retried = True
            rendered = self._call_gemini(
                contents,
                quality=quality,
                safety_tolerance=self.safety_retry_tolerance,
            )

        if rendered.size != room_image.size:
            rendered = rendered.resize(room_image.size, Image.Resampling.LANCZOS)

        return RenderOutput(
            image=rendered,
            provider="google-genai",
            model=self.model,
            quality=quality,
            prompt=prompt,
            reference_image_count=len(six_images),
            safety_retried=safety_retried,
        )


class StubGeminiRenderer:
    """Deterministic local renderer for dry-run mode & pytest.

    Synthesizes a shaded product + grounded contact shadow strictly inside edit_region
    with zero magenta border residue so align, pixel lock, occluders, grain, and gates
    all execute on real image pixels.
    """

    name = "stub-gemini-3.1-flash-image"

    def __init__(self, assets_dir: Optional[Path] = None) -> None:
        self.assets_dir = assets_dir

    def render(
        self,
        room_image: Image.Image,
        scene: SceneJson,
        surface: SceneSurface,
        anchor: list[float],
        edit_region: list[float],
        skus: list[str],
        px_per_cm: float,
        quality: QualityOption = "1K",
        object_box: Optional[list[float]] = None,
        retry_smaller: bool = False,
    ) -> RenderOutput:
        target_box = object_box or edit_region
        _ = draw_magenta_edit_border(room_image, target_box)
        ref_pack = load_reference_pack_multi(skus, self.assets_dir)
        prompt = build_gemini_prompt(
            scene,
            surface,
            anchor,
            edit_region,
            skus,
            px_per_cm,
            quality,
            object_box=target_box,
            retry_smaller=retry_smaller,
        )

        out = room_image.convert("RGBA").copy()
        w, h = out.size
        spec = resolve_product(skus[0]) if skus else resolve_product("facetvaas-roze")

        hex_val = spec.primary_color_hex.lstrip("#")
        rgb = tuple(int(hex_val[i : i + 2], 16) for i in (0, 2, 4))
        # Subtle warm/cool tint from scene.lighting.key_kelvin
        kelvin = scene.lighting.key_kelvin
        warmth = max(-18, min(18, round((4800 - kelvin) / 140.0)))
        lit_rgb = (
            max(0, min(255, rgb[0] + warmth)),
            rgb[1],
            max(0, min(255, rgb[2] - warmth)),
        )
        shade_rgb = tuple(max(0, int(c * 0.68)) for c in lit_rgb)

        ex1, ey1, ex2, ey2 = (
            round(edit_region[0] * w),
            round(edit_region[1] * h),
            round(edit_region[2] * w),
            round(edit_region[3] * h),
        )
        ew = max(16, ex2 - ex1)
        eh = max(16, ey2 - ey1)
        cx = (ex1 + ex2) // 2
        base_y = round(ey2 - eh * 0.14)

        # Grounded directional contact shadow
        shadow_layer = Image.new("RGBA", out.size, (0, 0, 0, 0))
        sdraw = ImageDraw.Draw(shadow_layer, "RGBA")
        rad = np.deg2rad(scene.lighting.shadow_direction_deg)
        sx_off = round(np.cos(rad) * ew * 0.12)
        sy_off = round(np.sin(rad) * eh * 0.04)
        sdraw.ellipse(
            (
                cx - ew // 3 + sx_off,
                base_y - max(4, eh // 16) + sy_off,
                cx + ew // 3 + sx_off,
                base_y + max(6, eh // 12) + sy_off,
            ),
            fill=(25, 22, 20, 105),
        )
        shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=4))
        out = Image.alpha_composite(out, shadow_layer)

        # Product silhouette inside edit_region
        prod_layer = Image.new("RGBA", out.size, (0, 0, 0, 0))
        pdraw = ImageDraw.Draw(prod_layer, "RGBA")
        body_top = round(ey1 + eh * 0.22)
        body_left = round(cx - ew * 0.24)
        body_right = round(cx + ew * 0.24)
        pdraw.rounded_rectangle(
            (body_left, body_top, body_right, base_y),
            radius=max(6, ew // 10),
            fill=(*lit_rgb, 248),
            outline=(*shade_rgb, 255),
            width=2,
        )
        # Highlight stripe for dimensional shading
        pdraw.rectangle(
            (body_left + max(2, ew // 24), body_top + 6, body_left + max(6, ew // 10), base_y - 6),
            fill=(255, 255, 255, 70),
        )
        if spec.category == "boeketten":
            for dx_f, dy_f, r_f in ((-0.12, -0.05, 0.10), (0.0, -0.11, 0.11), (0.12, -0.04, 0.09)):
                bx = round(cx + ew * dx_f)
                by = round(body_top + eh * dy_f)
                br = max(5, round(min(ew, eh) * r_f))
                pdraw.ellipse((bx - br, by - br, bx + br, by + br), fill=(214, 134, 146, 245))

        out = Image.alpha_composite(out, prod_layer).convert("RGB")
        return RenderOutput(
            image=out,
            provider="stub",
            model=self.name,
            quality=quality,
            prompt=prompt,
            reference_image_count=1 + len(ref_pack),
            safety_retried=False,
        )
