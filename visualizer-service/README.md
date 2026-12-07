# Vera & Valeur Interior Visualizer Service

Python FastAPI microservice implementing the 3-phase interior visualization pipeline with pixel lock for Vera & Valeur.

## Pipeline Architecture

1. **Phase 1 — Scene Analysis (`pipeline/stages/analyzer.py`)**
   - Claude Sonnet 5.5 (`temperature=0`), strict `scene.json` schema (`camera`, `lighting`, `room`, `surfaces[]`, `placements[]`, `blockers[]`).
   - Early exit on fatal blockers (`not_a_room`, `low_light`). A `person` blocker is always non-fatal because pixel lock protects faces.
2. **Surface Geometry (`pipeline/stages/geometry.py`)**
   - Planar homography (DLT/SVD) + bilinear fallback from `surfaces[].polygon` 4 corners to compute accurate `px_per_cm` and perspective validity.
3. **Phase 2 — Segmentation (`pipeline/stages/segmenter.py`)**
   - SAM 3 via `fal-ai/sam-3/image`:
     - Call 1: placement surface with `include_boxes` + `include_scores`, automatic fallback to Phase-1 polygon `box_prompts` if score `< 0.55`.
     - Call 2: foreground occluders with `return_multiple_masks=True`, `max_masks=6`.
   - Outputs `masks.json` with `edit_region` (+6% margin).
4. **Phase 3 — Rendering (`pipeline/stages/render_gemini.py`)**
   - Gemini 3.1 Flash Image via direct Google GenAI API with 6 reference images in order (room with thin magenta `edit_region` border, 3 angles on white, front variant, macro).
   - Prompt driven strictly by `scene.json` lighting (`shadow_direction_deg`, `key_kelvin`), `1K` default / `2K` option, `thinking_level=medium`, `num_images=1`, `output_format=png`, max 1 safety retry with `safety_tolerance=5`.
5. **Post-Processing & Pixel Lock (`pipeline/stages/geometry_align.py`, `compositor.py`, `gates.py`)**
   - Exact order: **Align** (FFT cross-correlation zoom/dx/dy with placement masked) -> **Pixel Lock** (8px inward feather inside `edit_region`, 100% original pixels outside) -> **Paste Occluders** -> **Film Grain Matching** -> **Quality Gate**.

## API Endpoints

- `POST /v1/upload` — Multipart upload (max 12MB, JPEG/PNG/HEIC), strips all EXIF metadata, resizes max 1536px, returns `{ photo_id, signed_url, width, height }`.
- `POST /v1/jobs` — Creates render job with `Idempotency-Key`, 24h render cache, IP+cookie rate limits (2/visitor/day, 5/hr anon, 30/hr email), and hard monthly cap of 160 renders.
- `GET /v1/jobs/{job_id}` — Polls job state (`queued`, `analysing`, `awaiting_choice`, `detecting`, `rendering`, `done`, `failed`) with Dutch labels and stage traces.
- `POST /v1/jobs/{job_id}/place` — Selects surface & anchor for multi-surface rooms (`{ surface_id, anchor }`).
- `GET /v1/status` — Returns `{ enabled, monthly_count, monthly_limit }`.
- `POST /v1/jobs/{job_id}/share` — Opt-in 30-day retention + delete token.
- `DELETE /v1/jobs/{job_id}/share/{token}` — Immediately deletes shared render.
- `GET /health` — Health & mode check.

## Local Development & Tests

```bash
cd visualizer-service
pip install -r requirements.txt
pytest -v
uvicorn app:app --reload --port 8000
```

When API keys are unset (or `VISUALIZER_DRY_RUN=true`), the service runs in deterministic stub mode so local development and automated tests work without external API calls.
