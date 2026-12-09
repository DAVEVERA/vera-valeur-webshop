from __future__ import annotations

import base64
import json
import re
from io import BytesIO
from typing import Protocol

import numpy as np
from PIL import Image

from catalog import resolve_product
from models import (
    SceneBlocker,
    SceneCamera,
    SceneJson,
    SceneLighting,
    ScenePlacement,
    SceneRoom,
    SceneSurface,
)


class AnalyzerPort(Protocol):
    name: str

    def analyze(self, image: Image.Image, skus: list[str]) -> SceneJson:
        ...


SCENE_SYSTEM_PROMPT = (
    "You are Phase 1 (Scene & Surface Analyzer) of the Vera & Valeur luxury interior visualizer. "
    "Analyze the uploaded interior room photograph for placing Dutch luxury vases, bowls, and silk flower bouquets "
    "on tables, sideboards, consoles, shelves, or windowsills. "
    "Return ONLY valid JSON matching the exact schema. Never invent furniture that is not in the photo. "
    "If a person is visible, include a blocker with code='person' and fatal=false (pixel lock protects faces; "
    "do NOT block rendering for a person). Set fatal=true for 'not_a_room' or 'low_light'."
)


def _build_user_prompt(skus: list[str]) -> str:
    specs = [resolve_product(s) for s in skus]
    products_desc = "; ".join(
        f"{p.name} ({p.variant}, {p.height_cm:.0f}cm H x {p.width_cm:.0f}cm W x {p.depth_cm:.0f}cm D)"
        for p in specs
    )
    return f"""
Analyze this photograph for placing: {products_desc}.

Return ONLY a JSON object with this exact structure:
{{
  "camera": {{
    "eye_height_cm": 135.0,
    "pitch_deg": -8.0,
    "fov_deg": 55.0,
    "vanishing_point": [0.5, 0.42]
  }},
  "lighting": {{
    "key_direction": "left-window",
    "key_kelvin": 4800,
    "softness": 0.65,
    "ambient_ratio": 0.45,
    "shadow_direction_deg": 135.0,
    "white_balance_cast": "warm-neutral"
  }},
  "room": {{
    "type": "living_room",
    "style": "modern-warm",
    "palette": ["#EAE4DC", "#C8B8A6", "#5E5247"]
  }},
  "surfaces": [
    {{
      "id": "surface-1",
      "label": "Eettafel",
      "type": "dining_table",
      "polygon": [[0.20, 0.58], [0.80, 0.58], [0.86, 0.78], [0.14, 0.78]],
      "estimated_width_cm": 180.0,
      "estimated_depth_cm": 90.0,
      "px_per_cm": 6.0,
      "confidence": 0.92
    }}
  ],
  "placements": [
    {{
      "surface_id": "surface-1",
      "anchor": [0.50, 0.66],
      "footprint_cm": [24.0, 24.0],
      "max_height_cm": 75.0,
      "px_per_cm": 6.0,
      "occluders": ["chair back in foreground"],
      "rationale": "Central focal point on the dining table with clear headroom."
    }}
  ],
  "blockers": []
}}

Rules:
- All polygon and anchor coordinates are normalized [0.0, 1.0] from top-left.
- Surface polygon corners MUST be ordered [top_left, top_right, bottom_right, bottom_left].
- SCALE CALIBRATION (CRITICAL): Calibrate `estimated_width_cm` and `px_per_cm` strictly using real architectural references visible in the room:
  * Coffee table (salontafel): height ~40 cm, width ~100–120 cm
  * Side table (bijzettafel): height ~45–55 cm, width ~45–55 cm
  * Dining table (eettafel): height ~75 cm, width ~160–220 cm
  * Sideboard / console / reception counter (dressoir / balie): height ~80–105 cm, width ~150–240 cm
  * Sofa seat height ~42–45 cm; standard doorway height ~210 cm
  Never underestimate `estimated_width_cm` (which would inflate `px_per_cm` and make vases look giant!).
- Detect up to 4 candidate horizontal placement surfaces (tables, sideboards, consoles, coffee tables, windowsills).
- Allowed blocker codes: "not_a_room", "low_light", "blurry", "obstructed", "person", "other".
- For "person", ALWAYS set "fatal": false.
- Do not include markdown fences or extra prose.
""".strip()


class ClaudeSceneAnalyzer:
    """Phase 1 analyzer using Claude Sonnet 5.5 at temperature=0 with strict SceneJson validation."""

    name = "claude-sonnet-5-5-scene-analyzer"

    def __init__(self, api_key: str, model: str = "claude-sonnet-5-5") -> None:
        self.model = model
        import anthropic

        self.client = anthropic.Anthropic(api_key=api_key, timeout=45.0, max_retries=1)

    @staticmethod
    def _encode_image(image: Image.Image) -> str:
        buf = BytesIO()
        image.convert("RGB").save(buf, format="JPEG", quality=90, optimize=True)
        return base64.b64encode(buf.getvalue()).decode("ascii")

    @staticmethod
    def _parse_json(text: str) -> dict:
        cleaned = text.strip()
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start < 0 or end <= start:
            raise ValueError("Claude returned no valid JSON object.")
        return json.loads(cleaned[start : end + 1])

    def analyze(self, image: Image.Image, skus: list[str]) -> SceneJson:
        req_kwargs = {
            "model": self.model,
            "max_tokens": 4096,
            "system": SCENE_SYSTEM_PROMPT,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": "image/jpeg",
                                "data": self._encode_image(image),
                            },
                        },
                        {"type": "text", "text": _build_user_prompt(skus)},
                    ],
                }
            ],
        }
        # Claude Sonnet 5.5+ deprecates the temperature parameter; pass temperature=0 only for models that accept it
        if "5-5" not in self.model and "5.5" not in self.model:
            req_kwargs["temperature"] = 0
        try:
            response = self.client.messages.create(**req_kwargs)
        except Exception as exc:
            if "temperature" in str(exc).lower() and "temperature" in req_kwargs:
                req_kwargs.pop("temperature", None)
                response = self.client.messages.create(**req_kwargs)
            else:
                raise
        if not response.content:
            raise RuntimeError("Claude scene analysis returned an empty response.")

        raw_text = "".join(
            block.text for block in response.content if getattr(block, "type", None) == "text"
        )
        if not raw_text.strip():
            block_types = [getattr(b, "type", type(b).__name__) for b in response.content]
            raise ValueError(
                f"Claude returned no text blocks (stop_reason={getattr(response, 'stop_reason', None)}, blocks={block_types})."
            )
        data = self._parse_json(raw_text)
        scene = SceneJson.model_validate(data)
        # Enforce invariant: 'person' blocker NEVER halts rendering
        for blocker in scene.blockers:
            if blocker.code == "person":
                blocker.fatal = False
        return scene


class StubSceneAnalyzer:
    """Deterministic local analyzer for dry-run mode and automated pytest suites."""

    name = "stub-scene-analyzer"

    def __init__(
        self,
        *,
        multi_surface: bool = False,
        inject_blockers: list[SceneBlocker] | None = None,
    ) -> None:
        self.multi_surface = multi_surface
        self.inject_blockers = inject_blockers or []

    def analyze(self, image: Image.Image, skus: list[str]) -> SceneJson:
        arr = np.asarray(image.convert("RGB"), dtype=np.float32)
        mean_luma = float(arr.mean())
        blockers: list[SceneBlocker] = list(self.inject_blockers)

        if mean_luma < 18.0 and not any(b.code == "low_light" for b in blockers):
            blockers.append(
                SceneBlocker(
                    code="low_light",
                    message="De foto is vrij donker. Daglicht geeft het mooiste resultaat.",
                    fatal=True,
                )
            )

        spec = resolve_product(skus[0]) if skus else resolve_product("facetvaas-roze")
        primary_surface = SceneSurface(
            id="surface-table-1",
            label="Eettafel",
            type="dining_table",
            polygon=[[0.22, 0.56], [0.78, 0.56], [0.85, 0.78], [0.15, 0.78]],
            estimated_width_cm=160.0,
            estimated_depth_cm=85.0,
            px_per_cm=max(1.0, round((image.width * 0.60) / 160.0, 2)),
            confidence=0.92,
        )
        surfaces = [primary_surface]
        placements = [
            ScenePlacement(
                surface_id=primary_surface.id,
                anchor=[0.50, 0.66],
                footprint_cm=[spec.width_cm, spec.depth_cm],
                max_height_cm=75.0,
                px_per_cm=primary_surface.px_per_cm,
                occluders=[],
                rationale="Midden van de eettafel met ruim zicht en natuurlijk zijlicht.",
            )
        ]

        if self.multi_surface:
            secondary_surface = SceneSurface(
                id="surface-sideboard-2",
                label="Dressoir",
                type="sideboard",
                polygon=[[0.06, 0.44], [0.28, 0.44], [0.30, 0.54], [0.05, 0.54]],
                estimated_width_cm=120.0,
                estimated_depth_cm=45.0,
                px_per_cm=max(1.0, round((image.width * 0.22) / 120.0, 2)),
                confidence=0.84,
            )
            surfaces.append(secondary_surface)
            placements.append(
                ScenePlacement(
                    surface_id=secondary_surface.id,
                    anchor=[0.17, 0.49],
                    footprint_cm=[spec.width_cm, spec.depth_cm],
                    max_height_cm=60.0,
                    px_per_cm=secondary_surface.px_per_cm,
                    occluders=[],
                    rationale="Zijdelingse plaatsing op het dressoir.",
                )
            )

        # Estimate warm vs cool white balance from RGB channel ratio
        r_mean, _, b_mean = arr[..., 0].mean(), arr[..., 1].mean(), arr[..., 2].mean()
        if r_mean > b_mean * 1.08:
            kelvin, cast = 3400, "warm"
        elif b_mean > r_mean * 1.08:
            kelvin, cast = 5800, "cool"
        else:
            kelvin, cast = 4600, "warm-neutral"

        for b in blockers:
            if b.code == "person":
                b.fatal = False

        return SceneJson(
            camera=SceneCamera(eye_height_cm=138.0, pitch_deg=-9.0, fov_deg=54.0, vanishing_point=[0.5, 0.42]),
            lighting=SceneLighting(
                key_direction="left-window",
                key_kelvin=kelvin,
                softness=0.68,
                ambient_ratio=0.45,
                shadow_direction_deg=128.0,
                white_balance_cast=cast,
            ),
            room=SceneRoom(type="living_room", style="modern-warm", palette=["#ECE6DE", "#C5B4A0", "#594E43"]),
            surfaces=surfaces,
            placements=placements,
            blockers=blockers,
        )
