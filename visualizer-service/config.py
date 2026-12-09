from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

_SERVICE_DIR = Path(__file__).resolve().parent


def _load_dotenv_if_present() -> None:
    env_file = _SERVICE_DIR / ".env"
    if not env_file.is_file():
        return
    try:
        from dotenv import load_dotenv

        load_dotenv(env_file, override=False)
        return
    except Exception:
        pass
    for raw in env_file.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


@dataclass(frozen=True)
class Settings:
    """Runtime configuration for the Vera & Valeur Visualizer microservice."""

    # External AI provider keys (when absent, dry-run/stub mode is automatically used)
    anthropic_api_key: str = ""
    claude_model: str = "claude-sonnet-5-5"
    fal_key: str = ""
    sam3_model: str = "fal-ai/sam-3/image"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.1-flash-image-preview"

    # Explicit dry-run override (True forces deterministic local stubs even if keys exist)
    dry_run: bool = False

    # Supabase persistence & private storage (optional; falls back to local disk + memory)
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_bucket: str = "visualizer-private"

    # Local storage & signed URL settings
    local_storage_dir: Path = Path("./.visualizer_data")
    public_base_url: str = "http://localhost:8000"
    signing_secret: str = "vv-dev-signing-secret-change-in-prod"
    signed_url_ttl_seconds: int = 3600  # 1 hour

    # Upload & image constraints
    max_upload_bytes: int = 12 * 1024 * 1024  # 12 MB
    max_image_edge: int = 1536
    max_image_pixels: int = 40_000_000

    # Retention & caching
    default_ttl_hours: int = 24
    share_ttl_days: int = 30

    # Rate limits & budget cap
    monthly_render_limit: int = 160
    daily_visitor_limit: int = 2
    daily_email_limit: int = 15
    hourly_anon_limit: int = 5
    hourly_email_limit: int = 30

    # Pipeline tuning
    sam3_min_score: float = 0.55
    sam3_max_occluder_masks: int = 6
    edit_region_margin: float = 0.06
    pixel_lock_feather_px: int = 14
    gemini_thinking_level: str = "medium"
    gemini_safety_retry_tolerance: int = 5

    # Internal service auth (optional shared secret between Next.js BFF and microservice)
    internal_api_key: str = ""

    # Product reference asset directory (optional)
    product_assets_dir: Path = Path("./assets/products")

    @property
    def use_stub_providers(self) -> bool:
        if self.dry_run:
            return True
        return not (self.anthropic_api_key and self.fal_key and self.gemini_api_key)

    @classmethod
    def from_env(cls) -> "Settings":
        _load_dotenv_if_present()

        def _bool(name: str, default: bool = False) -> bool:
            raw = os.getenv(name)
            if raw is None:
                return default
            return raw.strip().lower() in {"1", "true", "yes", "on"}

        def _int(name: str, default: int) -> int:
            raw = os.getenv(name)
            if raw is None or not raw.strip():
                return default
            return int(raw)

        raw_assets = os.getenv("VISUALIZER_PRODUCT_ASSETS_DIR", "").strip()
        if raw_assets:
            assets_path = Path(raw_assets)
            if not assets_path.is_absolute() and not assets_path.is_dir():
                assets_path = (_SERVICE_DIR / assets_path).resolve()
        else:
            assets_path = _SERVICE_DIR / "assets" / "products"

        return cls(
            anthropic_api_key=os.getenv("ANTHROPIC_API_KEY", "").strip(),
            claude_model=os.getenv("CLAUDE_MODEL", "claude-sonnet-5-5").strip(),
            fal_key=os.getenv("FAL_KEY", "").strip(),
            sam3_model=os.getenv("SAM3_MODEL", "fal-ai/sam-3/image").strip(),
            gemini_api_key=(
                os.getenv("GEMINI_API_KEY", "").strip()
                or os.getenv("GOOGLE_API_KEY", "").strip()
            ),
            gemini_model=os.getenv("GEMINI_MODEL", "gemini-3.1-flash-image-preview").strip(),
            dry_run=_bool("VISUALIZER_DRY_RUN", False),
            supabase_url=(
                os.getenv("SUPABASE_URL", "").strip()
                or os.getenv("NEXT_PUBLIC_SUPABASE_URL", "").strip()
            ),
            supabase_service_role_key=os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip(),
            supabase_bucket=os.getenv("SUPABASE_VISUALIZER_BUCKET", "visualizer-private").strip(),
            local_storage_dir=Path(os.getenv("VISUALIZER_STORAGE_DIR", "./.visualizer_data")),
            public_base_url=os.getenv("VISUALIZER_PUBLIC_BASE_URL", "http://localhost:8000").rstrip("/"),
            signing_secret=os.getenv("VISUALIZER_SIGNING_SECRET", "vv-dev-signing-secret-change-in-prod"),
            signed_url_ttl_seconds=_int("VISUALIZER_SIGNED_URL_TTL", 3600),
            max_upload_bytes=_int("VISUALIZER_MAX_UPLOAD_BYTES", 12 * 1024 * 1024),
            max_image_edge=_int("VISUALIZER_MAX_IMAGE_EDGE", 1536),
            default_ttl_hours=_int("VISUALIZER_DEFAULT_TTL_HOURS", 24),
            share_ttl_days=_int("VISUALIZER_SHARE_TTL_DAYS", 30),
            monthly_render_limit=_int("VISUALIZER_MONTHLY_LIMIT", 160),
            daily_visitor_limit=_int("VISUALIZER_DAILY_VISITOR_LIMIT", 2),
            daily_email_limit=_int("VISUALIZER_DAILY_EMAIL_LIMIT", 15),
            hourly_anon_limit=_int("VISUALIZER_HOURLY_ANON_LIMIT", 5),
            hourly_email_limit=_int("VISUALIZER_HOURLY_EMAIL_LIMIT", 30),
            internal_api_key=os.getenv("VISUALIZER_INTERNAL_API_KEY", "").strip(),
            product_assets_dir=assets_path,
        )
