from __future__ import annotations

import hashlib
import hmac
import time
import warnings
from io import BytesIO
from pathlib import Path
from typing import Optional
from urllib.parse import quote

import httpx
from PIL import Image, ImageOps

from config import Settings

# Optional HEIC/HEIF support when pillow-heif is installed
try:  # pragma: no cover
    import pillow_heif  # type: ignore

    pillow_heif.register_heif_opener()
    HEIF_SUPPORTED = True
except Exception:
    HEIF_SUPPORTED = False


ALLOWED_FORMATS = {"JPEG", "JPG", "PNG", "HEIF", "HEIC"}
ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/heic",
    "image/heif",
    "application/octet-stream",  # some mobile browsers send HEIC as octet-stream
}


class UploadValidationError(ValueError):
    """Raised when an uploaded photo violates size, format, or safety rules."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


def prepare_uploaded_image(
    raw: bytes,
    *,
    filename: str = "",
    content_type: str = "",
    max_bytes: int = 12 * 1024 * 1024,
    max_edge: int = 1536,
    max_pixels: int = 40_000_000,
) -> tuple[bytes, int, int, str]:
    """Validate upload, apply EXIF orientation, strip ALL EXIF metadata, and resize <= 1536px.

    Returns:
        (clean_bytes, width, height, output_content_type)
    """
    if not raw:
        raise UploadValidationError("Geen afbeeldingsdata ontvangen.", status_code=400)
    if len(raw) > max_bytes:
        raise UploadValidationError(
            f"Bestand is te groot (maximaal {max_bytes // (1024 * 1024)} MB).",
            status_code=413,
        )

    ct = (content_type or "").split(";")[0].strip().lower()
    ext = Path(filename or "").suffix.lower()
    if ct and ct not in ALLOWED_CONTENT_TYPES:
        raise UploadValidationError(
            "Alleen JPEG-, PNG- of HEIC-foto's zijn toegestaan.",
            status_code=415,
        )

    # Detect HEIC/HEIF magic box when pillow-heif is unavailable
    is_heic_bytes = len(raw) >= 12 and raw[4:8] == b"ftyp" and any(
        brand in raw[8:24] for brand in (b"heic", b"heix", b"hevc", b"mif1", b"msf1")
    )
    if (is_heic_bytes or ext in {".heic", ".heif"} or ct in {"image/heic", "image/heif"}) and not HEIF_SUPPORTED:
        raise UploadValidationError(
            "HEIC-decoder (pillow-heif) is niet geïnstalleerd op deze server.",
            status_code=415,
        )

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            source = Image.open(BytesIO(raw))
            fmt = (source.format or "").upper()
            if fmt not in ALLOWED_FORMATS:
                raise UploadValidationError(
                    "Ongeldig bestandsformaat. Gebruik JPEG, PNG of HEIC.",
                    status_code=415,
                )
            if source.width * source.height > max_pixels:
                raise UploadValidationError(
                    "Foto bevat te veel pixels. Verklein de foto en probeer opnieuw.",
                    status_code=400,
                )
            source.load()
    except UploadValidationError:
        raise
    except Exception as exc:
        raise UploadValidationError(f"Kan afbeelding niet lezen: {exc}", status_code=400) from exc

    # Respect orientation before stripping EXIF metadata
    oriented = ImageOps.exif_transpose(source).convert("RGB")
    if max(oriented.size) > max_edge:
        oriented.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)

    # Re-create clean pixel buffer with zero EXIF / GPS / camera metadata
    clean = Image.frombytes(oriented.mode, oriented.size, oriented.tobytes())

    out = BytesIO()
    if fmt == "PNG":
        clean.save(out, format="PNG", optimize=True)
        out_ct = "image/png"
    else:
        clean.save(out, format="JPEG", quality=92, optimize=True)
        out_ct = "image/jpeg"

    return out.getvalue(), clean.width, clean.height, out_ct


class PrivateStorage:
    """Private object storage with 1-hour signed URLs (Supabase Storage REST API or local disk)."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.root = settings.local_storage_dir.resolve()
        self.root.mkdir(parents=True, exist_ok=True)
        self._sb_url = settings.supabase_url.rstrip("/")
        self._sb_key = settings.supabase_service_role_key
        self._sb_bucket = settings.supabase_bucket
        self._sb_enabled = bool(self._sb_url and self._sb_key)

    @property
    def supabase_enabled(self) -> bool:
        return self._sb_enabled

    def _sb_headers(self, extra: Optional[dict[str, str]] = None) -> dict[str, str]:
        hdrs = {
            "apikey": self._sb_key,
            "Authorization": f"Bearer {self._sb_key}",
        }
        if extra:
            hdrs.update(extra)
        return hdrs

    def _safe_path(self, key: str) -> Path:
        normalized = key.lstrip("/").replace("\\", "/")
        if ".." in normalized.split("/"):
            raise ValueError("Invalid storage key.")
        target = (self.root / normalized).resolve()
        if not str(target).startswith(str(self.root)):
            raise ValueError("Storage path traversal blocked.")
        return target

    def put_bytes(self, key: str, data: bytes, content_type: str = "image/png") -> str:
        clean_key = key.lstrip("/")
        if self._sb_enabled:
            try:
                encoded = quote(clean_key, safe="/")
                resp = httpx.post(
                    f"{self._sb_url}/storage/v1/object/{self._sb_bucket}/{encoded}",
                    headers=self._sb_headers({"Content-Type": content_type, "x-upsert": "true"}),
                    content=data,
                    timeout=30.0,
                )
                if resp.status_code in (200, 201):
                    return clean_key
            except Exception:
                pass

        path = self._safe_path(clean_key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return clean_key

    def get_bytes(self, key: str) -> Optional[bytes]:
        clean_key = key.lstrip("/")
        if self._sb_enabled:
            try:
                encoded = quote(clean_key, safe="/")
                resp = httpx.get(
                    f"{self._sb_url}/storage/v1/object/authenticated/{self._sb_bucket}/{encoded}",
                    headers=self._sb_headers(),
                    timeout=30.0,
                )
                if resp.status_code == 200:
                    return resp.content
            except Exception:
                pass

        path = self._safe_path(clean_key)
        if not path.is_file():
            return None
        return path.read_bytes()

    def delete(self, key: str) -> bool:
        clean_key = key.lstrip("/")
        deleted = False
        if self._sb_enabled:
            try:
                resp = httpx.request(
                    "DELETE",
                    f"{self._sb_url}/storage/v1/object/{self._sb_bucket}",
                    headers=self._sb_headers({"Content-Type": "application/json"}),
                    json={"prefixes": [clean_key]},
                    timeout=20.0,
                )
                if resp.status_code in (200, 204):
                    deleted = True
            except Exception:
                pass

        path = self._safe_path(clean_key)
        if path.is_file():
            path.unlink()
            deleted = True
        return deleted

    def _sign(self, key: str, exp: int) -> str:
        msg = f"{key}:{exp}".encode("utf-8")
        return hmac.new(
            self.settings.signing_secret.encode("utf-8"),
            msg,
            hashlib.sha256,
        ).hexdigest()

    def create_signed_url(self, key: str, ttl_seconds: Optional[int] = None) -> str:
        clean_key = key.lstrip("/")
        ttl = ttl_seconds if ttl_seconds is not None else self.settings.signed_url_ttl_seconds
        if self._sb_enabled:
            try:
                encoded = quote(clean_key, safe="/")
                resp = httpx.post(
                    f"{self._sb_url}/storage/v1/object/sign/{self._sb_bucket}/{encoded}",
                    headers=self._sb_headers({"Content-Type": "application/json"}),
                    json={"expiresIn": int(ttl)},
                    timeout=20.0,
                )
                if resp.status_code == 200:
                    signed_path = resp.json().get("signedURL") or resp.json().get("signedUrl")
                    if signed_path:
                        if signed_path.startswith("http"):
                            return signed_path
                        if not signed_path.startswith("/storage/v1"):
                            signed_path = "/storage/v1" + signed_path
                        return f"{self._sb_url}{signed_path}"
            except Exception:
                pass

        exp = int(time.time()) + ttl
        sig = self._sign(clean_key, exp)
        encoded_key = quote(clean_key, safe="/")
        return f"{self.settings.public_base_url}/v1/files/{encoded_key}?exp={exp}&sig={sig}"

    def verify_signed_url(self, key: str, exp: int, sig: str) -> bool:
        if exp < int(time.time()):
            return False
        expected = self._sign(key, exp)
        return hmac.compare_digest(expected, sig)
