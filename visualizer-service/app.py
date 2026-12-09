from __future__ import annotations

import hmac
import logging
import secrets
import threading
import time
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from io import BytesIO
from typing import Any, Optional

from fastapi import BackgroundTasks, Cookie, FastAPI, File, Header, HTTPException, Query, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

from config import Settings
from models import (
    CreateJobRequest,
    CreateJobResponse,
    DeleteShareResponse,
    HealthResponse,
    JobState,
    JobStatusResponse,
    LightingOverride,
    MasksJson,
    PlaceRequest,
    PlaceResponse,
    QualityOption,
    SceneJson,
    ShareResponse,
    StageTrace,
    UploadResponse,
    VisualizerStatusResponse,
)
from pipeline.orchestrator import VisualizerOrchestrator
from rate_limit import UsageAndRateLimiter
from storage import PrivateStorage, UploadValidationError, prepare_uploaded_image


logger = logging.getLogger("visualizer")

STATUS_LABELS: dict[JobState, str] = {
    "queued": "In wachtrij",
    "analysing": "Ruimte & licht analyseren",
    "awaiting_choice": "Kies een plaatsingsvlak",
    "detecting": "Diepte & voorgrond maskeren (SAM 3)",
    "rendering": "Fotorealistische compositie renderen",
    "done": "Uw voorbeeld is gereed",
    "failed": "Mislukt",
}

STEP_TO_STATE: dict[str, JobState] = {
    "analysing": "analysing",
    "geometry": "analysing",
    "awaiting_choice": "awaiting_choice",
    "detecting": "detecting",
    "rendering": "rendering",
    "compositing": "rendering",
    "verifying": "rendering",
    "done": "done",
}

LIGHTING_PRESETS: dict[str, dict[str, Any]] = {
    "warm_evening": {"key_kelvin": 2800, "white_balance_cast": "warm", "softness": 0.75},
    "soft_daylight": {"key_kelvin": 4800, "white_balance_cast": "neutral", "softness": 0.65},
    "bright_morning": {"key_kelvin": 5600, "white_balance_cast": "cool", "softness": 0.45},
}


@dataclass
class PhotoRecord:
    photo_id: str
    storage_key: str
    width: int
    height: int
    content_type: str
    created_at: datetime
    expires_at: datetime


@dataclass
class JobRecord:
    job_id: str
    photo_id: str
    skus: list[str]
    quality: QualityOption
    state: JobState = "queued"
    progress: int = 5
    status_label: str = STATUS_LABELS["queued"]
    current_step: Optional[str] = "upload"
    step_meta: dict[str, Any] = field(default_factory=dict)
    surface_id: Optional[str] = None
    anchor: Optional[list[float]] = None
    auto_place: bool = True
    lighting_override: LightingOverride = "auto"
    ignore_low_light: bool = False
    scene: Optional[SceneJson] = None
    masks: Optional[MasksJson] = None
    result_storage_key: Optional[str] = None
    error: Optional[str] = None
    error_code: Optional[str] = None
    remaining_today: Optional[int] = None
    requires_email: Optional[bool] = None
    visitor_id: Optional[str] = None
    client_ip: Optional[str] = None
    quota_refunded: bool = False
    traces: list[StageTrace] = field(default_factory=list)
    share_opt_in: bool = False
    share_expires_at: Optional[datetime] = None
    delete_token: Optional[str] = None
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    expires_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc) + timedelta(hours=24))


class VisualizerServiceState:
    """Thread-safe service container holding storage, rate limiter, orchestrator, and job store."""

    def __init__(
        self,
        settings: Optional[Settings] = None,
        orchestrator: Optional[VisualizerOrchestrator] = None,
    ) -> None:
        self.settings = settings or Settings.from_env()
        self.storage = PrivateStorage(self.settings)
        self.limiter = UsageAndRateLimiter(self.settings)
        self.orchestrator = orchestrator or VisualizerOrchestrator(self.settings, self.storage)
        self._lock = threading.Lock()
        self.photos: dict[str, PhotoRecord] = {}
        self.jobs: dict[str, JobRecord] = {}
        self.scene_cache: dict[str, tuple[SceneJson, float]] = {}  # photo_id -> (scene, expires_epoch)

    def _set_state(
        self,
        job: JobRecord,
        state: JobState,
        progress: int,
        *,
        step_key: Optional[str] = None,
        status_label: Optional[str] = None,
        detail: Optional[dict[str, Any]] = None,
    ) -> None:
        elapsed = round((datetime.now(timezone.utc) - job.created_at).total_seconds(), 1)
        with self._lock:
            job.state = state
            job.progress = progress
            job.status_label = status_label or STATUS_LABELS[state]
            if step_key is not None:
                job.current_step = step_key
            if detail:
                job.step_meta.update(detail)
            job.step_meta["elapsed_s"] = elapsed

    def _make_stage_cb(self, job: JobRecord):
        def _cb(step_key: str, progress: int, label: str, detail: dict[str, Any]) -> None:
            mapped_state = STEP_TO_STATE.get(step_key, job.state)
            self._set_state(
                job,
                mapped_state,
                progress,
                step_key=step_key,
                status_label=label,
                detail=detail,
            )

        return _cb

    def execute_phase1_and_maybe_render(self, job_id: str) -> None:
        with self._lock:
            job = self.jobs.get(job_id)
            if job is None:
                return
            photo = self.photos.get(job.photo_id)
        if photo is None:
            self._fail_job(job_id, "photo_not_found", "Geüploade foto is niet meer beschikbaar.")
            return

        raw = self.storage.get_bytes(photo.storage_key)
        if raw is None:
            self._fail_job(job_id, "photo_expired", "Foto is verlopen of verwijderd.")
            return

        try:
            stage_cb = self._make_stage_cb(job)
            now_epoch = time.time()
            cached_scene: Optional[SceneJson] = None
            with self._lock:
                entry = self.scene_cache.get(job.photo_id)
                if entry and entry[1] > now_epoch:
                    cached_scene = entry[0].model_copy(deep=True)
                elif entry:
                    self.scene_cache.pop(job.photo_id, None)

            if cached_scene is not None:
                scene = cached_scene
                needs_choice = len(scene.surfaces) != 1
                with self._lock:
                    job.scene = scene
                    job.traces.append(
                        StageTrace(
                            name="phase1_scene_analysis",
                            adapter="scene-cache",
                            duration_ms=0.0,
                            status="skipped",
                            metadata={"cached": True, "surfaces": len(scene.surfaces)},
                        )
                    )
            else:
                self._set_state(job, "analysing", 15, step_key="analysing")
                room_img = Image.open(BytesIO(raw)).convert("RGB")
                p1 = self.orchestrator.run_phase1(
                    room_img,
                    job.skus,
                    ignore_low_light=job.ignore_low_light,
                    on_stage=stage_cb,
                )
                with self._lock:
                    job.scene = p1.scene
                    job.traces.extend(p1.traces)

                if p1.fatal_blockers:
                    first = p1.fatal_blockers[0]
                    self._fail_job(job_id, first.code, first.message)
                    return

                scene = p1.scene
                needs_choice = p1.needs_surface_choice
                ttl_s = self.settings.default_ttl_hours * 3600
                with self._lock:
                    self.scene_cache[job.photo_id] = (scene.model_copy(deep=True), time.time() + ttl_s)

            # Pause in awaiting_choice ONLY when auto_place=False and caller did not pre-select surface/anchor
            if not job.auto_place and job.surface_id is None and job.anchor is None and needs_choice:
                self._set_state(job, "awaiting_choice", 35, step_key="awaiting_choice")
                return

            # Auto-select highest-confidence surface & placement anchor if not explicitly provided
            with self._lock:
                if job.surface_id is None and scene.surfaces:
                    best_surface = max(scene.surfaces, key=lambda s: s.confidence)
                    job.surface_id = best_surface.id
                if job.anchor is None and job.surface_id is not None:
                    matching = next((p for p in scene.placements if p.surface_id == job.surface_id), None)
                    if matching is not None:
                        job.anchor = list(matching.anchor)
                    else:
                        surf_obj = next((s for s in scene.surfaces if s.id == job.surface_id), None)
                        if surf_obj is not None:
                            cx = sum(pt[0] for pt in surf_obj.polygon) / 4.0
                            cy = sum(pt[1] for pt in surf_obj.polygon) / 4.0
                            job.anchor = [round(cx, 4), round(cy, 4)]

            self.execute_phase2_and_3(job_id)
        except Exception:
            logger.exception("Visualizer Phase 1 failed for job_id=%s", job_id)
            self._fail_job(
                job_id,
                "pipeline_error",
                "Het analyseren van de foto lukte tijdelijk niet. Probeer het opnieuw of laat je e-mailadres achter.",
            )

    def execute_phase2_and_3(self, job_id: str) -> None:
        with self._lock:
            job = self.jobs.get(job_id)
            if job is None or job.scene is None:
                return
            photo = self.photos.get(job.photo_id)
            scene = job.scene.model_copy(deep=True)
            surface_id = job.surface_id
            anchor = job.anchor
            skus = list(job.skus)
            quality = job.quality
            lighting_override = job.lighting_override or "auto"
        if photo is None:
            self._fail_job(job_id, "photo_not_found", "Foto niet gevonden.")
            return

        # Apply optional Configurator lighting override without mutating the cached base scene
        preset = LIGHTING_PRESETS.get(lighting_override)
        if preset:
            scene.lighting.key_kelvin = preset["key_kelvin"]
            scene.lighting.white_balance_cast = preset["white_balance_cast"]
            scene.lighting.softness = preset["softness"]
            with self._lock:
                job.scene = scene
                job.step_meta["key_kelvin"] = scene.lighting.key_kelvin

        raw = self.storage.get_bytes(photo.storage_key)
        if raw is None:
            self._fail_job(job_id, "photo_expired", "Foto is verlopen.")
            return

        try:
            stage_cb = self._make_stage_cb(job)
            self._set_state(job, "detecting", 50, step_key="detecting")
            room_img = Image.open(BytesIO(raw)).convert("RGB")
            photo_signed_url = self.storage.create_signed_url(photo.storage_key)

            p23 = self.orchestrator.run_phase2_and_3(
                room_img,
                photo_signed_url,
                scene,
                surface_id=surface_id,
                anchor=anchor,
                skus=skus,
                quality=quality,
                job_id=job_id,
                on_stage=stage_cb,
            )

            with self._lock:
                job.traces.extend(p23.traces)
                job.masks = p23.masks

            if not p23.quality_report.get("passed", False):
                failed_names = [
                    c["name"] for c in p23.quality_report.get("checks", []) if not c.get("passed")
                ]
                self._fail_job(
                    job_id,
                    "quality_gate_failed",
                    f"Kwaliteitscontrole niet geslaagd ({', '.join(failed_names)}).",
                )
                return

            result_key = f"renders/{job_id}/result.png"
            self.storage.put_bytes(result_key, p23.png_bytes, "image/png")

            cache_key = self.limiter.build_cache_key(
                job.photo_id, skus, surface_id, anchor, quality, lighting_override
            )
            self.limiter.store_cache(cache_key, job_id)

            elapsed = round((datetime.now(timezone.utc) - job.created_at).total_seconds(), 1)
            with self._lock:
                job.result_storage_key = result_key
                job.state = "done"
                job.progress = 100
                job.current_step = "done"
                job.status_label = STATUS_LABELS["done"]
                job.step_meta["elapsed_s"] = elapsed
        except Exception:
            logger.exception("Visualizer Phase 2/3 render failed for job_id=%s", job_id)
            self._fail_job(
                job_id,
                "render_error",
                "Het renderen lukte tijdelijk niet. Probeer het opnieuw of laat je e-mailadres achter.",
            )

    def _fail_job(self, job_id: str, code: str, message: str) -> None:
        refund_target: Optional[tuple[str, str]] = None
        with self._lock:
            job = self.jobs.get(job_id)
            if job is None:
                return
            job.state = "failed"
            job.progress = 100
            job.status_label = STATUS_LABELS["failed"]
            job.error_code = code
            job.error = message
            if not job.quota_refunded and job.visitor_id and job.client_ip:
                job.quota_refunded = True
                refund_target = (job.visitor_id, job.client_ip)
        if refund_target is not None:
            self.limiter.refund(visitor_id=refund_target[0], ip=refund_target[1])


def create_app(
    settings: Optional[Settings] = None,
    orchestrator: Optional[VisualizerOrchestrator] = None,
) -> FastAPI:
    state = VisualizerServiceState(settings=settings, orchestrator=orchestrator)

    app = FastAPI(
        title="Vera & Valeur Interior Visualizer Service",
        version="1.0.0",
        description="3-phase luxury interior visualizer pipeline with SAM 3 segmentation, Gemini 3.1 Flash Image, and pixel lock.",
    )
    app.state.service = state

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    def _verify_internal_key(x_internal_key: Optional[str]) -> None:
        required = state.settings.internal_api_key
        if required and not hmac.compare_digest(x_internal_key or "", required):
            raise HTTPException(status_code=401, detail="Ongeldige interne API-sleutel.")

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        enabled, count, limit = state.limiter.get_monthly_status()
        return HealthResponse(
            status="ok",
            mode="stub" if state.settings.use_stub_providers else "live",
            monthly_count=count,
            monthly_limit=limit,
            enabled=enabled,
        )

    @app.get("/v1/status", response_model=VisualizerStatusResponse)
    def get_status() -> VisualizerStatusResponse:
        enabled, count, limit = state.limiter.get_monthly_status()
        return VisualizerStatusResponse(
            enabled=enabled,
            monthly_count=count,
            monthly_limit=limit,
        )

    @app.post("/v1/upload", response_model=UploadResponse)
    async def upload_photo(
        file: UploadFile = File(...),
        x_internal_key: Optional[str] = Header(default=None),
    ) -> UploadResponse:
        _verify_internal_key(x_internal_key)
        raw = await file.read(state.settings.max_upload_bytes + 1)
        try:
            clean_bytes, width, height, out_ct = prepare_uploaded_image(
                raw,
                filename=file.filename or "",
                content_type=file.content_type or "",
                max_bytes=state.settings.max_upload_bytes,
                max_edge=state.settings.max_image_edge,
                max_pixels=state.settings.max_image_pixels,
            )
        except UploadValidationError as exc:
            raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

        photo_id = str(uuid.uuid4())
        ext = "png" if out_ct == "image/png" else "jpg"
        storage_key = f"uploads/{photo_id}.{ext}"
        state.storage.put_bytes(storage_key, clean_bytes, out_ct)

        now = datetime.now(timezone.utc)
        record = PhotoRecord(
            photo_id=photo_id,
            storage_key=storage_key,
            width=width,
            height=height,
            content_type=out_ct,
            created_at=now,
            expires_at=now + timedelta(hours=state.settings.default_ttl_hours),
        )
        with state._lock:
            state.photos[photo_id] = record

        signed_url = state.storage.create_signed_url(
            storage_key, ttl_seconds=state.settings.signed_url_ttl_seconds
        )
        return UploadResponse(
            photo_id=photo_id,
            signed_url=signed_url,
            width=width,
            height=height,
        )

    @app.post("/v1/jobs", response_model=CreateJobResponse)
    def create_job(
        payload: CreateJobRequest,
        request: Request,
        background_tasks: BackgroundTasks,
        idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
        x_visitor_id: Optional[str] = Header(default=None, alias="X-Visitor-Id"),
        x_internal_key: Optional[str] = Header(default=None),
        vv_visitor_id: Optional[str] = Cookie(default=None),
    ) -> CreateJobResponse:
        _verify_internal_key(x_internal_key)

        with state._lock:
            if payload.photo_id not in state.photos:
                raise HTTPException(status_code=404, detail="Onbekende photo_id. Upload eerst een foto.")

        # 1. Idempotency-Key check (zero cost on replay)
        existing_id = state.limiter.lookup_idempotency(idempotency_key)
        if existing_id:
            with state._lock:
                existing = state.jobs.get(existing_id)
            if existing is not None:
                return CreateJobResponse(job_id=existing.job_id, state=existing.state, cached=True)

        # 2. 24h render cache check for identical photo + sku + surface + anchor + quality + lighting
        lighting_override: LightingOverride = payload.lighting_override or "auto"
        cache_key = state.limiter.build_cache_key(
            payload.photo_id,
            payload.sku,
            payload.surface_id,
            payload.anchor,
            payload.quality,
            lighting_override,
        )
        cached_id = state.limiter.lookup_cache(cache_key)
        if cached_id:
            with state._lock:
                cached_job = state.jobs.get(cached_id)
            if cached_job is not None and cached_job.state == "done":
                state.limiter.store_idempotency(idempotency_key, cached_job.job_id)
                return CreateJobResponse(job_id=cached_job.job_id, state=cached_job.state, cached=True)

        # 3. Rate limits & monthly cap (160/month, 2/visitor/day, 5/hr anon, 30/hr email)
        client_ip = (
            request.headers.get("x-forwarded-for", "").split(",")[0].strip()
            or (request.client.host if request.client else "127.0.0.1")
        )
        visitor = x_visitor_id or vv_visitor_id or f"anon-{client_ip}"
        check = state.limiter.check_and_consume(
            visitor_id=visitor,
            ip=client_ip,
            email=payload.email,
        )
        if not check.allowed:
            detail_payload: dict[str, Any] = {
                "error_code": check.error_code,
                "message": check.message,
            }
            if check.requires_email:
                detail_payload["requires_email"] = True
            raise HTTPException(
                status_code=check.status_code,
                detail=detail_payload,
            )

        job_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        job = JobRecord(
            job_id=job_id,
            photo_id=payload.photo_id,
            skus=list(payload.sku),
            quality=payload.quality,
            surface_id=payload.surface_id,
            anchor=payload.anchor,
            auto_place=payload.auto_place,
            lighting_override=lighting_override,
            ignore_low_light=payload.ignore_low_light,
            remaining_today=check.remaining_today,
            requires_email=check.requires_email,
            visitor_id=visitor,
            client_ip=client_ip,
            created_at=now,
            expires_at=now + timedelta(hours=state.settings.default_ttl_hours),
        )
        with state._lock:
            state.jobs[job_id] = job
        state.limiter.store_idempotency(idempotency_key, job_id)

        background_tasks.add_task(state.execute_phase1_and_maybe_render, job_id)
        return CreateJobResponse(job_id=job_id, state="queued", cached=False)

    @app.get("/v1/jobs/{job_id}", response_model=JobStatusResponse)
    def get_job(
        job_id: str,
        x_internal_key: Optional[str] = Header(default=None),
    ) -> JobStatusResponse:
        _verify_internal_key(x_internal_key)
        with state._lock:
            job = state.jobs.get(job_id)
        if job is None:
            raise HTTPException(status_code=404, detail="Job niet gevonden.")

        result_url: Optional[str] = None
        if job.result_storage_key and job.state == "done":
            result_url = state.storage.create_signed_url(
                job.result_storage_key,
                ttl_seconds=state.settings.signed_url_ttl_seconds,
            )

        elapsed = round((datetime.now(timezone.utc) - job.created_at).total_seconds(), 1)
        step_meta = dict(job.step_meta)
        step_meta["elapsed_s"] = elapsed

        return JobStatusResponse(
            job_id=job.job_id,
            state=job.state,
            progress=job.progress,
            status_label=job.status_label,
            current_step=job.current_step,
            step_meta=step_meta,
            scene=job.scene,
            surfaces=job.scene.surfaces if job.scene else None,
            selected_surface_id=job.surface_id,
            selected_anchor=job.anchor,
            masks=job.masks,
            result_url=result_url,
            error=job.error,
            error_code=job.error_code,
            remaining_today=job.remaining_today,
            requires_email=job.requires_email,
            trace=job.traces,
        )

    @app.post("/v1/jobs/{job_id}/place", response_model=PlaceResponse)
    def place_on_surface(
        job_id: str,
        payload: PlaceRequest,
        background_tasks: BackgroundTasks,
        x_internal_key: Optional[str] = Header(default=None),
    ) -> PlaceResponse:
        _verify_internal_key(x_internal_key)
        with state._lock:
            job = state.jobs.get(job_id)
            if job is None:
                raise HTTPException(status_code=404, detail="Job niet gevonden.")
            if job.scene is None:
                raise HTTPException(status_code=409, detail="Ruimte-analyse is nog niet gereed.")
            job.surface_id = payload.surface_id
            job.anchor = payload.anchor
            job.state = "rendering"
            job.progress = 60
            job.status_label = STATUS_LABELS["rendering"]

        background_tasks.add_task(state.execute_phase2_and_3, job_id)
        return PlaceResponse(job_id=job_id, state="rendering")

    @app.post("/v1/jobs/{job_id}/share", response_model=ShareResponse)
    def opt_in_share(
        job_id: str,
        x_internal_key: Optional[str] = Header(default=None),
    ) -> ShareResponse:
        _verify_internal_key(x_internal_key)
        with state._lock:
            job = state.jobs.get(job_id)
            if job is None:
                raise HTTPException(status_code=404, detail="Job niet gevonden.")
            if job.state != "done" or not job.result_storage_key:
                raise HTTPException(status_code=409, detail="Alleen voltooide renders kunnen gedeeld worden.")

            now = datetime.now(timezone.utc)
            share_exp = now + timedelta(days=state.settings.share_ttl_days)
            if not job.delete_token:
                job.delete_token = secrets.token_urlsafe(24)
            job.share_opt_in = True
            job.share_expires_at = share_exp
            token = job.delete_token
            result_key = job.result_storage_key

        share_url = state.storage.create_signed_url(
            result_key,
            ttl_seconds=state.settings.share_ttl_days * 86400,
        )
        return ShareResponse(
            job_id=job_id,
            share_url=share_url,
            delete_token=token,
            expires_at=share_exp.isoformat(),
        )

    @app.delete("/v1/jobs/{job_id}/share/{token}", response_model=DeleteShareResponse)
    def delete_shared_render(job_id: str, token: str) -> DeleteShareResponse:
        with state._lock:
            job = state.jobs.get(job_id)
            if job is None or not job.delete_token:
                raise HTTPException(status_code=404, detail="Gedeelde render niet gevonden.")
            if not hmac.compare_digest(job.delete_token, token):
                raise HTTPException(status_code=403, detail="Ongeldig verwijder-token.")
            result_key = job.result_storage_key
            job.share_opt_in = False
            job.share_expires_at = None
            job.delete_token = None
            job.result_storage_key = None

        if result_key:
            state.storage.delete(result_key)
        return DeleteShareResponse(job_id=job_id, deleted=True)

    @app.get("/v1/files/{key:path}")
    def serve_signed_file(
        key: str,
        exp: int = Query(...),
        sig: str = Query(...),
    ) -> Response:
        if not state.storage.verify_signed_url(key, exp, sig):
            raise HTTPException(status_code=403, detail="Ondertekende URL is ongeldig of verlopen.")
        data = state.storage.get_bytes(key)
        if data is None:
            raise HTTPException(status_code=404, detail="Bestand niet gevonden.")
        media_type = "image/png" if key.lower().endswith(".png") else "image/jpeg"
        return Response(content=data, media_type=media_type, headers={"Cache-Control": "private, max-age=300"})

    return app


app = create_app()
