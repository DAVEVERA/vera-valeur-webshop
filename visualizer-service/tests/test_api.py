from __future__ import annotations

from io import BytesIO
from urllib.parse import urlparse

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app import create_app
from config import Settings
from pipeline.orchestrator import VisualizerOrchestrator
from pipeline.stages.analyzer import StubSceneAnalyzer
from storage import PrivateStorage


def _make_jpeg_bytes(
    width: int = 900,
    height: int = 650,
    *,
    with_exif: bool = False,
) -> bytes:
    img = Image.new("RGB", (width, height), (235, 229, 220))
    draw = ImageDraw.Draw(img)
    draw.rectangle((40, 60, 220, 320), fill=(248, 250, 252), outline=(90, 82, 76), width=5)
    draw.polygon(
        [(width * 0.22, height * 0.56), (width * 0.78, height * 0.56), (width * 0.85, height * 0.78), (width * 0.15, height * 0.78)],
        fill=(162, 128, 98),
        outline=(100, 76, 54),
    )
    buf = BytesIO()
    if with_exif:
        exif = Image.Exif()
        exif[271] = "Apple"  # Make
        exif[272] = "iPhone 16 Pro"  # Model
        exif[305] = "iOS 19.1"  # Software
        img.save(buf, format="JPEG", quality=90, exif=exif)
    else:
        img.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def _make_client(tmp_path, *, multi_surface: bool = False) -> TestClient:
    settings = Settings(
        local_storage_dir=tmp_path / "storage",
        dry_run=True,
        public_base_url="http://testserver",
    )
    storage = PrivateStorage(settings)
    orchestrator = VisualizerOrchestrator(
        settings,
        storage,
        analyzer=StubSceneAnalyzer(multi_surface=multi_surface),
    )
    app = create_app(settings=settings, orchestrator=orchestrator)
    return TestClient(app)


def test_health_and_status(tmp_path):
    client = _make_client(tmp_path)
    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"
    assert h.json()["mode"] == "stub"

    s = client.get("/v1/status")
    assert s.status_code == 200
    assert s.json() == {"enabled": True, "monthly_count": 0, "monthly_limit": 160}


def test_upload_strips_exif_and_resizes_1536(tmp_path):
    client = _make_client(tmp_path)
    raw = _make_jpeg_bytes(2200, 1600, with_exif=True)
    # Confirm input actually has EXIF
    assert len(Image.open(BytesIO(raw)).getexif()) >= 2

    resp = client.post(
        "/v1/upload",
        files={"file": ("room.jpg", raw, "image/jpeg")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["width"] == 1536
    assert data["height"] <= 1536
    assert data["photo_id"]

    # Fetch via signed URL and verify EXIF was stripped completely
    parsed = urlparse(data["signed_url"])
    file_resp = client.get(f"{parsed.path}?{parsed.query}")
    assert file_resp.status_code == 200
    stored_img = Image.open(BytesIO(file_resp.content))
    assert len(stored_img.getexif()) == 0


def test_upload_rejects_oversized_and_invalid_type(tmp_path):
    client = _make_client(tmp_path)
    oversized = b"\xff" * (12 * 1024 * 1024 + 10)
    r1 = client.post("/v1/upload", files={"file": ("big.jpg", oversized, "image/jpeg")})
    assert r1.status_code == 413

    r2 = client.post("/v1/upload", files={"file": ("doc.txt", b"hello", "text/plain")})
    assert r2.status_code == 415


def test_single_surface_job_skips_awaiting_choice_and_finishes(tmp_path):
    client = _make_client(tmp_path, multi_surface=False)
    up = client.post("/v1/upload", files={"file": ("room.jpg", _make_jpeg_bytes(), "image/jpeg")}).json()

    create = client.post(
        "/v1/jobs",
        json={"photo_id": up["photo_id"], "sku": ["pioenen-roze-facetvaas"], "quality": "1K"},
        headers={"Idempotency-Key": "idem-single-1", "X-Visitor-Id": "visitor-1"},
    )
    assert create.status_code == 200
    job_id = create.json()["job_id"]
    assert create.json()["state"] == "queued"

    status = client.get(f"/v1/jobs/{job_id}")
    assert status.status_code == 200
    body = status.json()
    assert body["state"] == "done"
    assert body["progress"] == 100
    assert body["result_url"] is not None
    assert body["scene"] is not None
    assert len(body["surfaces"]) == 1
    assert len(body["trace"]) >= 5


def test_multi_surface_pauses_awaiting_choice_then_places(tmp_path):
    client = _make_client(tmp_path, multi_surface=True)
    up = client.post("/v1/upload", files={"file": ("room.jpg", _make_jpeg_bytes(), "image/jpeg")}).json()

    create = client.post(
        "/v1/jobs",
        json={
            "photo_id": up["photo_id"],
            "sku": ["facetvaas-terracotta"],
            "quality": "2K",
            "auto_place": False,
        },
        headers={"X-Visitor-Id": "visitor-multi"},
    )
    assert create.status_code == 200
    job_id = create.json()["job_id"]

    mid = client.get(f"/v1/jobs/{job_id}").json()
    assert mid["state"] == "awaiting_choice"
    assert len(mid["surfaces"]) == 2

    placed = client.post(
        f"/v1/jobs/{job_id}/place",
        json={"surface_id": mid["surfaces"][1]["id"], "anchor": [0.17, 0.49]},
    )
    assert placed.status_code == 200
    assert placed.json()["state"] == "rendering"

    done = client.get(f"/v1/jobs/{job_id}").json()
    assert done["state"] == "done"
    assert done["result_url"] is not None
    assert done["selected_surface_id"] == mid["surfaces"][1]["id"]
    assert done["selected_anchor"] == [0.17, 0.49]


def test_idempotency_key_and_cache_avoid_double_billing(tmp_path):
    client = _make_client(tmp_path)
    up = client.post("/v1/upload", files={"file": ("room.jpg", _make_jpeg_bytes(), "image/jpeg")}).json()

    r1 = client.post(
        "/v1/jobs",
        json={"photo_id": up["photo_id"], "sku": ["facetvaas-roze"], "quality": "1K"},
        headers={"Idempotency-Key": "same-key-123", "X-Visitor-Id": "v-idem"},
    ).json()
    r2 = client.post(
        "/v1/jobs",
        json={"photo_id": up["photo_id"], "sku": ["facetvaas-roze"], "quality": "1K"},
        headers={"Idempotency-Key": "same-key-123", "X-Visitor-Id": "v-idem"},
    ).json()

    assert r1["job_id"] == r2["job_id"]
    assert r2["cached"] is True
    assert client.get("/v1/status").json()["monthly_count"] == 1


def test_daily_visitor_limit_and_monthly_cap_160(tmp_path):
    client = _make_client(tmp_path)
    up = client.post("/v1/upload", files={"file": ("room.jpg", _make_jpeg_bytes(), "image/jpeg")}).json()

    # 1st & 2nd renders succeed for same visitor
    r1 = client.post(
        "/v1/jobs",
        json={"photo_id": up["photo_id"], "sku": ["facetvaas-roze"], "quality": "1K"},
        headers={"X-Visitor-Id": "v-limit"},
    )
    r2 = client.post(
        "/v1/jobs",
        json={"photo_id": up["photo_id"], "sku": ["facetvaas-saliegroen"], "quality": "1K"},
        headers={"X-Visitor-Id": "v-limit"},
    )
    assert r1.status_code == 200
    assert r2.status_code == 200

    # 3rd anonymous render same day triggers email_required gate (2 renders/anon/day)
    r3 = client.post(
        "/v1/jobs",
        json={"photo_id": up["photo_id"], "sku": ["facetvaas-terracotta"], "quality": "1K"},
        headers={"X-Visitor-Id": "v-limit"},
    )
    assert r3.status_code == 429
    assert r3.json()["detail"]["error_code"] == "email_required"
    assert r3.json()["detail"]["requires_email"] is True

    # Providing email unlocks higher daily_email_limit (15/day)
    r3_email = client.post(
        "/v1/jobs",
        json={
            "photo_id": up["photo_id"],
            "sku": ["facetvaas-terracotta"],
            "quality": "1K",
            "email": "atelier@veravaleur.com",
        },
        headers={"X-Visitor-Id": "v-limit"},
    )
    assert r3_email.status_code == 200

    # Simulate reaching monthly cap of 160
    client.app.state.service.limiter.set_monthly_count_for_test(160)
    status = client.get("/v1/status").json()
    assert status == {"enabled": False, "monthly_count": 160, "monthly_limit": 160}

    r_cap = client.post(
        "/v1/jobs",
        json={"photo_id": up["photo_id"], "sku": ["plateau-creme"], "quality": "1K"},
        headers={"X-Visitor-Id": "brand-new-visitor"},
    )
    assert r_cap.status_code == 503
    assert r_cap.json()["detail"]["error_code"] == "monthly_budget_exhausted"


def test_share_30d_and_delete_token(tmp_path):
    client = _make_client(tmp_path)
    up = client.post("/v1/upload", files={"file": ("room.jpg", _make_jpeg_bytes(), "image/jpeg")}).json()
    job_id = client.post(
        "/v1/jobs",
        json={"photo_id": up["photo_id"], "sku": ["orchidee-creme-vaas"], "quality": "1K"},
        headers={"X-Visitor-Id": "v-share"},
    ).json()["job_id"]

    share = client.post(f"/v1/jobs/{job_id}/share")
    assert share.status_code == 200
    share_data = share.json()
    assert share_data["delete_token"]
    assert share_data["share_url"]

    # Wrong token -> 403
    bad_del = client.delete(f"/v1/jobs/{job_id}/share/wrong-token")
    assert bad_del.status_code == 403

    # Valid token -> 200 and deletes underlying file
    ok_del = client.delete(f"/v1/jobs/{job_id}/share/{share_data['delete_token']}")
    assert ok_del.status_code == 200
    assert ok_del.json() == {"job_id": job_id, "deleted": True}

    parsed = urlparse(share_data["share_url"])
    gone = client.get(f"{parsed.path}?{parsed.query}")
    assert gone.status_code == 404


def test_email_registered_visitor_gets_daily_email_limit(tmp_path):
    settings = Settings(
        local_storage_dir=tmp_path / "storage",
        dry_run=True,
        public_base_url="http://testserver",
        daily_visitor_limit=2,
        daily_email_limit=4,
        hourly_email_limit=30,
    )
    storage = PrivateStorage(settings)
    orchestrator = VisualizerOrchestrator(settings, storage, analyzer=StubSceneAnalyzer())
    client = TestClient(create_app(settings=settings, orchestrator=orchestrator))

    up = client.post("/v1/upload", files={"file": ("room.jpg", _make_jpeg_bytes(), "image/jpeg")}).json()
    skus = ["facetvaas-roze", "facetvaas-saliegroen", "facetvaas-terracotta", "plateau-creme"]
    for sku in skus:
        resp = client.post(
            "/v1/jobs",
            json={"photo_id": up["photo_id"], "sku": [sku], "quality": "1K", "email": "test@veravaleur.com"},
            headers={"X-Visitor-Id": "v-email-pro"},
        )
        assert resp.status_code == 200

    # 5th render exceeds daily_email_limit=4 -> daily_limit_reached (429)
    r5 = client.post(
        "/v1/jobs",
        json={"photo_id": up["photo_id"], "sku": ["orchidee-creme-vaas"], "quality": "1K", "email": "test@veravaleur.com"},
        headers={"X-Visitor-Id": "v-email-pro"},
    )
    assert r5.status_code == 429
    assert r5.json()["detail"]["error_code"] == "daily_limit_reached"


def test_failed_or_blocked_job_refunds_quota(tmp_path):
    from models import SceneBlocker

    settings = Settings(
        local_storage_dir=tmp_path / "storage",
        dry_run=True,
        public_base_url="http://testserver",
    )
    storage = PrivateStorage(settings)
    blocker_analyzer = StubSceneAnalyzer(
        inject_blockers=[SceneBlocker(code="not_a_room", message="Geen interieurfoto.", fatal=True)]
    )
    orchestrator = VisualizerOrchestrator(settings, storage, analyzer=blocker_analyzer)
    client = TestClient(create_app(settings=settings, orchestrator=orchestrator))

    up = client.post("/v1/upload", files={"file": ("room.jpg", _make_jpeg_bytes(), "image/jpeg")}).json()
    res = client.post(
        "/v1/jobs",
        json={"photo_id": up["photo_id"], "sku": ["facetvaas-roze"], "quality": "1K"},
        headers={"X-Visitor-Id": "v-refund"},
    )
    assert res.status_code == 200
    job_id = res.json()["job_id"]

    status = client.get(f"/v1/jobs/{job_id}").json()
    assert status["state"] == "failed"
    assert status["error_code"] == "not_a_room"

    # Monthly count and visitor quota were refunded back to 0
    assert client.get("/v1/status").json()["monthly_count"] == 0


def test_auto_place_lighting_override_scene_cache_and_multi_sku(tmp_path):
    client = _make_client(tmp_path, multi_surface=True)
    up = client.post("/v1/upload", files={"file": ("room.jpg", _make_jpeg_bytes(), "image/jpeg")}).json()

    # 1. Default auto_place=True on multi-surface room skips awaiting_choice and picks best surface
    r1 = client.post(
        "/v1/jobs",
        json={
            "photo_id": up["photo_id"],
            "sku": ["pioenen-roze-facetvaas"],
            "quality": "1K",
            "email": "config@veravaleur.com",
        },
        headers={"X-Visitor-Id": "v-config"},
    )
    assert r1.status_code == 200
    j1 = client.get(f"/v1/jobs/{r1.json()['job_id']}").json()
    assert j1["state"] == "done"
    assert len(j1["surfaces"]) == 2
    assert j1["selected_surface_id"] == j1["surfaces"][0]["id"]  # highest confidence (0.92 vs 0.84)
    assert j1["selected_anchor"] is not None

    # 2. Regenerate from Configurator with lighting_override + 3 SKUs -> reuses cached Phase-1 scene!
    r2 = client.post(
        "/v1/jobs",
        json={
            "photo_id": up["photo_id"],
            "sku": ["pioenen-roze-facetvaas", "facetvaas-saliegroen", "plateau-creme"],
            "quality": "1K",
            "surface_id": j1["surfaces"][1]["id"],
            "anchor": [0.17, 0.49],
            "lighting_override": "warm_evening",
            "email": "config@veravaleur.com",
        },
        headers={"X-Visitor-Id": "v-config"},
    )
    assert r2.status_code == 200
    assert r2.json()["cached"] is False
    j2 = client.get(f"/v1/jobs/{r2.json()['job_id']}").json()
    assert j2["state"] == "done"
    assert j2["selected_surface_id"] == j1["surfaces"][1]["id"]
    assert j2["scene"]["lighting"]["key_kelvin"] == 2800
    assert j2["scene"]["lighting"]["white_balance_cast"] == "warm"
    # Verify Phase-1 scene cache skipped Claude analysis
    p1_trace = next(t for t in j2["trace"] if t["name"] == "phase1_scene_analysis")
    assert p1_trace["adapter"] == "scene-cache"
    assert p1_trace["status"] == "skipped"
