from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field, field_validator


JobState = Literal[
    "queued",
    "analysing",
    "awaiting_choice",
    "detecting",
    "rendering",
    "done",
    "failed",
]

QualityOption = Literal["1K", "2K"]
LightingOverride = Literal["auto", "warm_evening", "soft_daylight", "bright_morning"]


# ───────── Phase 1: Scene Analysis Schema (scene.json) ─────────

class SceneCamera(BaseModel):
    eye_height_cm: float = Field(default=135.0, ge=30.0, le=350.0)
    pitch_deg: float = Field(default=-8.0, ge=-60.0, le=60.0)
    fov_deg: float = Field(default=55.0, ge=20.0, le=120.0)
    vanishing_point: Optional[list[float]] = Field(default=None, description="Normalized [x, y] vanishing point")


class SceneLighting(BaseModel):
    key_direction: str = Field(default="left-window", description="Primary light direction description")
    key_kelvin: int = Field(default=4800, ge=1800, le=10000)
    softness: float = Field(default=0.65, ge=0.0, le=1.0)
    ambient_ratio: float = Field(default=0.45, ge=0.0, le=1.0)
    shadow_direction_deg: float = Field(default=135.0, ge=0.0, le=360.0)
    white_balance_cast: str = Field(default="warm-neutral")


class SceneRoom(BaseModel):
    type: str = Field(default="living_room")
    style: str = Field(default="modern-warm")
    palette: list[str] = Field(default_factory=lambda: ["#EAE4DC", "#C8B8A6", "#5E5247"])


class SceneSurface(BaseModel):
    id: str
    label: str
    type: str = Field(default="table", description="dining_table, coffee_table, sideboard, console, shelf, windowsill")
    # 4 corners [top_left, top_right, bottom_right, bottom_left] in normalized [0..1, 0..1] coords
    polygon: list[list[float]] = Field(..., min_length=4, max_length=4)
    estimated_width_cm: float = Field(default=140.0, gt=5.0, le=600.0)
    estimated_depth_cm: float = Field(default=70.0, gt=5.0, le=300.0)
    px_per_cm: float = Field(default=6.0, gt=0.1, le=200.0)
    confidence: float = Field(default=0.85, ge=0.0, le=1.0)

    @field_validator("polygon")
    @classmethod
    def validate_polygon(cls, value: list[list[float]]) -> list[list[float]]:
        if len(value) != 4:
            raise ValueError("Surface polygon must contain exactly 4 corner points.")
        for pt in value:
            if len(pt) != 2:
                raise ValueError("Each polygon corner must be [x, y].")
            if not (0.0 <= float(pt[0]) <= 1.0 and 0.0 <= float(pt[1]) <= 1.0):
                raise ValueError("Surface polygon coordinates must be normalized in [0.0, 1.0].")
        return [[float(pt[0]), float(pt[1])] for pt in value]


class ScenePlacement(BaseModel):
    surface_id: str
    anchor: list[float] = Field(..., min_length=2, max_length=2, description="Normalized [x, y] contact center")
    footprint_cm: list[float] = Field(default_factory=lambda: [24.0, 24.0], min_length=2, max_length=2)
    max_height_cm: float = Field(default=65.0, gt=5.0, le=250.0)
    px_per_cm: float = Field(default=6.0, gt=0.1, le=200.0)
    occluders: list[str] = Field(default_factory=list)
    rationale: str = Field(default="")


class SceneBlocker(BaseModel):
    code: Literal["not_a_room", "low_light", "blurry", "obstructed", "person", "other"]
    message: str
    fatal: bool = Field(
        default=True,
        description="Whether this blocker halts rendering. 'person' is always non-fatal because pixel lock protects faces.",
    )


class SceneJson(BaseModel):
    camera: SceneCamera = Field(default_factory=SceneCamera)
    lighting: SceneLighting = Field(default_factory=SceneLighting)
    room: SceneRoom = Field(default_factory=SceneRoom)
    surfaces: list[SceneSurface] = Field(default_factory=list)
    placements: list[ScenePlacement] = Field(default_factory=list)
    blockers: list[SceneBlocker] = Field(default_factory=list)

    def fatal_blockers(self, *, ignore_low_light: bool = False) -> list[SceneBlocker]:
        """Return blockers that should stop rendering. 'person' NEVER stops rendering."""
        result: list[SceneBlocker] = []
        for blocker in self.blockers:
            if blocker.code == "person":
                continue
            if blocker.code == "low_light" and ignore_low_light:
                continue
            if blocker.fatal:
                result.append(blocker)
        return result


# ───────── Phase 2: Segmentation Schema (masks.json) ─────────

class MasksJson(BaseModel):
    placement_mask_url: str
    placement_box: list[float] = Field(..., min_length=4, max_length=4, description="Normalized [x1, y1, x2, y2]")
    occluder_mask_urls: list[str] = Field(default_factory=list)
    object_box: Optional[list[float]] = Field(
        default=None,
        min_length=4,
        max_length=4,
        description="Exact physical product target box [x1, y1, x2, y2] in normalized coords",
    )
    edit_region: list[float] = Field(..., min_length=4, max_length=4, description="Normalized [x1, y1, x2, y2] pixel-lock blend window")
    confidence: float = Field(ge=0.0, le=1.0)
    fallback_used: bool = False


# ───────── Observability / Tracing ─────────

class StageTrace(BaseModel):
    name: str
    adapter: str
    duration_ms: float
    status: Literal["ok", "skipped", "failed"] = "ok"
    metadata: dict[str, Any] = Field(default_factory=dict)


# ───────── FastAPI Request / Response Contracts ─────────

class UploadResponse(BaseModel):
    photo_id: str
    signed_url: str
    width: int
    height: int


class CreateJobRequest(BaseModel):
    photo_id: str
    sku: list[str] = Field(..., min_length=1, max_length=3)
    quality: QualityOption = "1K"
    email: Optional[str] = None
    auto_place: bool = True
    surface_id: Optional[str] = None
    anchor: Optional[list[float]] = Field(default=None, min_length=2, max_length=2)
    lighting_override: Optional[LightingOverride] = "auto"
    ignore_low_light: bool = False


class CreateJobResponse(BaseModel):
    job_id: str
    state: JobState
    cached: bool = False


class PlaceRequest(BaseModel):
    surface_id: str
    anchor: list[float] = Field(..., min_length=2, max_length=2)

    @field_validator("anchor")
    @classmethod
    def validate_anchor(cls, value: list[float]) -> list[float]:
        x, y = float(value[0]), float(value[1])
        if not (0.0 <= x <= 1.0 and 0.0 <= y <= 1.0):
            raise ValueError("Anchor coordinates must be normalized in [0.0, 1.0].")
        return [x, y]


class PlaceResponse(BaseModel):
    job_id: str
    state: JobState


class JobStatusResponse(BaseModel):
    job_id: str
    state: JobState
    progress: int = Field(ge=0, le=100)
    status_label: str
    current_step: Optional[str] = None
    step_meta: Optional[dict[str, Any]] = None
    scene: Optional[SceneJson] = None
    surfaces: Optional[list[SceneSurface]] = None
    selected_surface_id: Optional[str] = None
    selected_anchor: Optional[list[float]] = None
    masks: Optional[MasksJson] = None
    result_url: Optional[str] = None
    error: Optional[str] = None
    error_code: Optional[str] = None
    remaining_today: Optional[int] = None
    requires_email: Optional[bool] = None
    trace: Optional[list[StageTrace]] = None


class VisualizerStatusResponse(BaseModel):
    enabled: bool
    monthly_count: int
    monthly_limit: int


class ShareResponse(BaseModel):
    job_id: str
    share_url: str
    delete_token: str
    expires_at: str


class DeleteShareResponse(BaseModel):
    job_id: str
    deleted: bool


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    mode: Literal["live", "stub"]
    monthly_count: int
    monthly_limit: int
    enabled: bool
