#!/usr/bin/env python3
"""Curate and generate primary + hover image pairs for all 61 products in
`vazen` (24), `zijden-bloemen` (34), and `schalen-displays` (3).

Strict rules:
- vazen:            primary = empty vase (zero flowers), hover = exact same vase WITH bouquet
- zijden-bloemen:   primary = solo bouquet (bound stems, zero vase), hover = exact bouquet IN a real catalog vase
- schalen-displays: primary = empty bowl/display (zero props), hover = exact same bowl/display styled

Outputs:
- public/images/catalog-pairs/<slug>-primary.webp / <slug>-hover.webp (max 960px, WebP q=80)
- lib/catalog-hover-pairs.json
"""
from __future__ import annotations

import concurrent.futures
import json
import os
import re
import sys
import time
from io import BytesIO
from pathlib import Path
from typing import Any, Optional

from google import genai
from google.genai import types
from PIL import Image, ImageOps

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = REPO_ROOT / "public"
PAIRS_DIR = PUBLIC_DIR / "images" / "catalog-pairs"
OUT_JSON = REPO_ROOT / "lib" / "catalog-hover-pairs.json"
CACHE_JSON = REPO_ROOT / "scripts" / ".classify_cache.json"

CLASSIFY_MODEL = "gemini-3.5-flash-lite"
IMAGE_MODEL = "gemini-3.1-flash-image-preview"
MAX_EDGE = 960
WEBP_QUALITY = 80


def load_gemini_key() -> str:
    key = os.getenv("GEMINI_API_KEY", "").strip() or os.getenv("GOOGLE_API_KEY", "").strip()
    if key:
        return key
    env_path = REPO_ROOT / "visualizer-service" / ".env"
    if env_path.is_file():
        for raw in env_path.read_text(encoding="utf-8").splitlines():
            s = raw.strip()
            if s and not s.startswith("#") and "=" in s:
                k, v = s.split("=", 1)
                if k.strip() in ("GEMINI_API_KEY", "GOOGLE_API_KEY") and v.strip():
                    return v.strip().strip('"').strip("'")
    raise RuntimeError("GEMINI_API_KEY not found in environment or visualizer-service/.env")


def clean_customer_name(text: str) -> str:
    s = re.sub(r"(?i)blooming\s*good", "Vera & Valeur", text)
    s = re.sub(r"(?i)\bGood\s+Vase\.?\s*", "Vaas ", s)
    s = re.sub(r"(?i)^Good\s+", "", s)
    return re.sub(r"\s{2,}", " ", s).strip()


# Curated 14 products in the 3 target categories (from lib/seed.ts) with real seed reference images
CURATED_TARGET_PRODUCTS: list[dict[str, Any]] = [
    # 4 curated vazen
    {
        "slug": "vase-ondine",
        "name": "Vase Ondine",
        "category": "vazen",
        "material": "Mondgeblazen glas, licht getint, golvend silhouet, 38 cm hoog",
        "images": ["/images/vazen/lege-geometrische-facetvaas-pastel-1.png"],
    },
    {
        "slug": "vase-colonne",
        "name": "Vase Colonne",
        "category": "vazen",
        "material": "Sculpturale zuilvaas uit gezoet Romeins travertin, 52 cm hoog",
        "images": ["/images/bloemstukken/travertijnvaas-met-luchtig-boeket-2.png"],
    },
    {
        "slug": "bol-ombre",
        "name": "Bol Ombre",
        "category": "vazen",
        "material": "Bolvormige vaas in mondgeblazen rookglas met zacht kleurverloop, 24 cm hoog",
        "images": ["/images/vazen/lege-geometrische-facetvaas-pastel-2.png"],
    },
    {
        "slug": "vase-fumee",
        "name": "Vase Fumée",
        "category": "vazen",
        "material": "Slanke vaas in mondgeblazen rookglas met heldere glazen kraag, 44 cm hoog",
        "images": ["/images/vazen/lege-geometrische-facetvaas-pastel-4.png"],
    },
    # 7 curated zijden-bloemen
    {
        "slug": "pivoine-sauvage",
        "name": "Pivoine Sauvage",
        "category": "zijden-bloemen",
        "material": "Zeven zijden pioenrozen in oud-roze en poeder, 62 cm hoog",
        "images": ["/images/bloemstukken/roze-geometrische-facetvaas-met-pioenrozen-en-anemonen.png"],
        "preferred_vase": "vase-ondine",
    },
    {
        "slug": "rose-de-mai",
        "name": "Rose de Mai",
        "category": "zijden-bloemen",
        "material": "Twaalf zijden tuinrozen in warme oud-roze en poedertinten, 48 cm hoog",
        "images": ["/images/bloemstukken/rozenautumn.png"],
        "preferred_vase": "bol-ombre",
    },
    {
        "slug": "orchidee-blanche",
        "name": "Orchidée Blanche",
        "category": "zijden-bloemen",
        "material": "Twee takken witte zijden phalaenopsis orchidee, 58 cm hoog",
        "images": ["/images/bloemstukken/boeket-orchidee-lisianthus-hazenstaartgras-creme-vaas.png"],
        "preferred_vase": "vase-colonne",
    },
    {
        "slug": "hortensia-poudre",
        "name": "Hortensia Poudré",
        "category": "zijden-bloemen",
        "material": "Drie volle zijden hortensiakoppen in poederroze met zachtgroen hart, 50 cm hoog",
        "images": ["/images/bloemstukken/smalltensia.png"],
        "preferred_vase": "vase-ondine",
    },
    {
        "slug": "lys-martagon",
        "name": "Lys Martagon",
        "category": "zijden-bloemen",
        "material": "Vijf stelen zijden Turkse lelies in oud-roze en crème, 74 cm hoog",
        "images": ["/images/bloemstukken/minimalcalla.png"],
        "preferred_vase": "vase-fumee",
    },
    {
        "slug": "branche-de-cerisier",
        "name": "Branche de Cerisier",
        "category": "zijden-bloemen",
        "material": "Drie hoge takken zijden kersenbloesem in zacht blush-roze, 90 cm hoog",
        "images": ["/images/bloemstukken/creme-bolvaas-met-witte-callas-en-bloesemtak.png"],
        "preferred_vase": "vase-colonne",
    },
    {
        "slug": "renoncule-pale",
        "name": "Renoncule Pâle",
        "category": "zijden-bloemen",
        "material": "Negen zijden ranonkels in crème tot zacht abrikoos, 42 cm hoog",
        "images": ["/images/bloemstukken/terracotta-geometrische-facetvaas-met-klaprozen-en-ranonkels.png"],
        "preferred_vase": "vase-ondine",
    },
    # 3 curated schalen-displays
    {
        "slug": "coupe-lune",
        "name": "Coupe Lune",
        "category": "schalen-displays",
        "material": "Lage handgevormde keramieken schaal op voet met mat glazuur, 34 cm doorsnede",
        "images": ["/images/schalen/lila-geometrische-keramiek-schaal.png"],
    },
    {
        "slug": "plateau-laiton",
        "name": "Plateau Laiton",
        "category": "schalen-displays",
        "material": "Rond plateau van geborsteld massief messing op drie lage voeten, 48 cm doorsnede",
        "images": ["/images/vazen/terracotta-plateau-kaarsen-droogbloemen.jpg"],
    },
    {
        "slug": "coupe-travertin",
        "name": "Coupe Travertin",
        "category": "schalen-displays",
        "material": "Ondiepe ronde schaal uit één stuk natuurlijk travertin, 40 cm doorsnede",
        "images": ["/images/schalen/beige-travertijn-ronde-schaal-met-facetrand.png"],
    },
]


def load_all_target_products() -> list[dict[str, Any]]:
    products = list(CURATED_TARGET_PRODUCTS)
    seen = {p["slug"] for p in products}

    bg = json.loads((REPO_ROOT / "lib" / "bloominggood-catalog.json").read_text(encoding="utf-8"))
    for item in bg:
        cat = item.get("category")
        if cat not in ("vazen", "zijden-bloemen", "schalen-displays"):
            continue
        slug = item["slug"]
        if slug in seen:
            continue
        seen.add(slug)
        products.append(
            {
                "slug": slug,
                "name": clean_customer_name(item["name"]),
                "category": cat,
                "material": f"{item.get('material_label', '')}, hoogte circa {item.get('height_cm', 45)} cm",
                "images": list(item.get("images") or []),
                "colors": [c.get("name", "") for c in (item.get("colors") or [])],
            }
        )
    return products


def image_to_part(img_path: Path, max_side: int = 768) -> types.Part:
    with Image.open(img_path) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        if max(im.size) > max_side:
            im.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        buf = BytesIO()
        im.save(buf, format="JPEG", quality=88)
        return types.Part(inline_data=types.Blob(data=buf.getvalue(), mime_type="image/jpeg"))


def classify_image(client: genai.Client, img_rel: str, category: str) -> str:
    img_path = PUBLIC_DIR / img_rel.lstrip("/")
    if not img_path.is_file():
        return "other"

    if category == "vazen":
        prompt = (
            "Look at this product photo. Classify strictly as ONE word:\n"
            "- empty_vase (ONLY an empty vase/pot with ZERO flowers, stems, or foliage inside)\n"
            "- vase_with_bouquet (a vase WITH flowers, stems, or greenery arranged inside)\n"
            "- other (anything else)\n"
            "Return ONLY the single label."
        )
        valid = {"empty_vase", "vase_with_bouquet", "other"}
    elif category == "zijden-bloemen":
        prompt = (
            "Look at this product photo. Classify strictly as ONE word:\n"
            "- bouquet_only (ONLY flowers/stems/bouquet with NO vase, pot, or container visible)\n"
            "- bouquet_in_vase (flowers/bouquet placed inside a vase, pot, or container)\n"
            "- other (anything else)\n"
            "Return ONLY the single label."
        )
        valid = {"bouquet_only", "bouquet_in_vase", "other"}
    else:
        prompt = (
            "Look at this product photo. Classify strictly as ONE word:\n"
            "- empty_dish (ONLY an empty bowl, tray, or display with ZERO flowers, candles, or props on/in it)\n"
            "- styled_dish (a bowl, tray, or display styled WITH flowers, candles, or decor items)\n"
            "- other (anything else)\n"
            "Return ONLY the single label."
        )
        valid = {"empty_dish", "styled_dish", "other"}

    part = image_to_part(img_path, max_side=512)
    for attempt in range(3):
        try:
            resp = client.models.generate_content(
                model=CLASSIFY_MODEL,
                contents=[part, prompt],
                config=types.GenerateContentConfig(temperature=0, max_output_tokens=20),
            )
            txt = (resp.text or "").strip().lower()
            for v in valid:
                if v in txt:
                    return v
            return "other"
        except Exception as exc:
            time.sleep(2.0 * (attempt + 1))
            if attempt == 2:
                print(f"[warn] classify failed for {img_rel}: {exc}", flush=True)
    return "other"


def generate_webp_image(
    client: genai.Client,
    ref_paths: list[Path],
    prompt: str,
    dest_path: Path,
) -> bool:
    if dest_path.is_file() and dest_path.stat().st_size > 5000:
        return True

    parts = [image_to_part(p, max_side=960) for p in ref_paths if p.is_file()]
    if not parts:
        return False

    contents = [*parts, prompt]
    for attempt in range(4):
        try:
            cfg = types.GenerateContentConfig(
                response_modalities=["IMAGE"],
                candidate_count=1,
            )
            resp = client.models.generate_content(
                model=IMAGE_MODEL,
                contents=contents,
                config=cfg,
            )
            candidates = getattr(resp, "candidates", None) or []
            if not candidates or not candidates[0].content:
                raise RuntimeError("No candidate returned")
            img_bytes = None
            for part in candidates[0].content.parts or []:
                inline = getattr(part, "inline_data", None)
                if inline and inline.data:
                    img_bytes = inline.data
                    break
            if not img_bytes:
                raise RuntimeError("No inline image data")

            im = Image.open(BytesIO(img_bytes)).convert("RGB")
            if max(im.size) > MAX_EDGE:
                im.thumbnail((MAX_EDGE, MAX_EDGE), Image.Resampling.LANCZOS)
            clean = Image.frombytes(im.mode, im.size, im.tobytes())
            dest_path.parent.mkdir(parents=True, exist_ok=True)
            clean.save(dest_path, format="WEBP", quality=WEBP_QUALITY, method=4)
            return True
        except Exception as exc:
            wait_s = 3.0 * (attempt + 1)
            print(f"[retry {attempt+1}/4] {dest_path.name}: {str(exc)[:140]} (sleep {wait_s}s)", flush=True)
            time.sleep(wait_s)
    return False


def main() -> int:
    api_key = load_gemini_key()
    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(api_version="v1beta"),
    )
    PAIRS_DIR.mkdir(parents=True, exist_ok=True)

    products = load_all_target_products()
    by_cat_counts: dict[str, int] = {}
    for p in products:
        by_cat_counts[p["category"]] = by_cat_counts.get(p["category"], 0) + 1
    print(f"[init] Loaded {len(products)} target products: {by_cat_counts}", flush=True)

    # Load or build classification cache
    classify_cache: dict[str, str] = {}
    if CACHE_JSON.is_file():
        try:
            classify_cache = json.loads(CACHE_JSON.read_text(encoding="utf-8"))
        except Exception:
            classify_cache = {}

    to_classify: list[tuple[str, str]] = []
    for prod in products:
        for img_rel in prod["images"]:
            cache_key = f"{prod['category']}|{img_rel}"
            if cache_key not in classify_cache:
                to_classify.append((prod["category"], img_rel))

    if to_classify:
        print(f"[phase1] Classifying {len(to_classify)} existing product images via {CLASSIFY_MODEL}...", flush=True)
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
            futs = {
                pool.submit(classify_image, client, img_rel, cat): f"{cat}|{img_rel}"
                for cat, img_rel in to_classify
            }
            done = 0
            for fut in concurrent.futures.as_completed(futs):
                ck = futs[fut]
                classify_cache[ck] = fut.result()
                done += 1
                if done % 25 == 0 or done == len(to_classify):
                    print(f"[phase1] classified {done}/{len(to_classify)}", flush=True)
        CACHE_JSON.write_text(json.dumps(classify_cache, indent=2) + "\n", encoding="utf-8")

    # Organize classified images per product
    reused_count = 0
    generated_count = 0
    pairs: dict[str, dict[str, Any]] = {}

    vases = [p for p in products if p["category"] == "vazen"]
    bouquets = [p for p in products if p["category"] == "zijden-bloemen"]
    dishes = [p for p in products if p["category"] == "schalen-displays"]

    # ── WAVE A: Ensure ALL 24 VAZEN have verified empty-vase `primary` first ──
    vase_primary_tasks: list[tuple[dict[str, Any], Path, list[Path], str]] = []
    vase_hover_tasks: list[tuple[dict[str, Any], Path, list[Path], str]] = []
    vase_empty_map: dict[str, tuple[str, str]] = {}  # slug -> (name, public_empty_path)

    for v in vases:
        slug = v["slug"]
        empty_existing = next(
            (im for im in v["images"] if classify_cache.get(f"vazen|{im}") == "empty_vase"),
            None,
        )
        bouquet_existing = next(
            (im for im in v["images"] if classify_cache.get(f"vazen|{im}") == "vase_with_bouquet"),
            None,
        )
        ref_rel = empty_existing or (v["images"][0] if v["images"] else "")
        ref_path = PUBLIC_DIR / ref_rel.lstrip("/")

        if empty_existing:
            prim_url = empty_existing
            reused_count += 1
        else:
            dest = PAIRS_DIR / f"{slug}-primary.webp"
            prim_url = f"/images/catalog-pairs/{dest.name}"
            prompt = (
                f"Luxury editorial studio product photograph of ONLY the empty vase '{v['name']}' ({v['material']}) "
                f"shown in the reference image. Remove ALL flowers, stems, leaves, and props completely so the vase is "
                f"100% EMPTY with a clean visible rim. Preserve the exact vase shape, color, glaze/glass texture, and proportions. "
                f"Place centered on a soft warm off-white editorial studio plinth/background (#FAF7F2) with soft natural daylight "
                f"and subtle grounded shadow. Vertical 4:5 studio composition, ultra-photorealistic."
            )
            vase_primary_tasks.append((v, dest, [ref_path], prompt))

        vase_empty_map[slug] = (v["name"], prim_url)

        if bouquet_existing:
            hov_url = bouquet_existing
            reused_count += 1
        else:
            dest_h = PAIRS_DIR / f"{slug}-hover.webp"
            hov_url = f"/images/catalog-pairs/{dest_h.name}"
            # Will reference the verified empty vase primary image (once Wave A completes)
            vase_hover_tasks.append((v, dest_h, [], ""))

        pairs[slug] = {
            "category": "vazen",
            "primary": prim_url,
            "hover": hov_url,
            "hover_label": "Met boeket",
        }

    if vase_primary_tasks:
        print(f"[waveA] Generating {len(vase_primary_tasks)} empty-vase primary images...", flush=True)
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            futs = {
                pool.submit(generate_webp_image, client, refs, prompt, dest): (v["slug"], dest)
                for v, dest, refs, prompt in vase_primary_tasks
            }
            for fut in concurrent.futures.as_completed(futs):
                slug, dest = futs[fut]
                ok = fut.result()
                if ok:
                    generated_count += 1
                else:
                    raise RuntimeError(f"Failed generating empty vase primary for {slug}")

    # Build Wave B tasks: vase hovers + dish primary/hover + bouquet primary/hover (in catalog vases!)
    wave_b_tasks: list[tuple[str, str, Path, list[Path], str]] = []

    # 1. Missing vase hovers (exact same empty vase + refined silk flower bouquet)
    for v, dest_h, _, _ in vase_hover_tasks:
        slug = v["slug"]
        empty_rel = vase_empty_map[slug][1]
        empty_path = PUBLIC_DIR / empty_rel.lstrip("/")
        prompt = (
            f"Luxury editorial studio product photograph of the EXACT vase '{v['name']}' shown in Image 1 "
            f"({v['material']}), now styled with a refined, airy luxury silk flower bouquet (soft peonies, ranunculus, "
            f"and delicate botanical foliage in harmonious neutral/blush/sage tones) naturally arranged inside it. "
            f"Keep the vase 100% identical in shape, color, texture, and proportions to Image 1. "
            f"Clean warm off-white editorial studio background (#FAF7F2), soft natural daylight, grounded shadow, 4:5 vertical framing."
        )
        wave_b_tasks.append((slug, "hover", dest_h, [empty_path], prompt))

    # 2. Schalen & displays (3 products)
    for d in dishes:
        slug = d["slug"]
        empty_existing = next(
            (im for im in d["images"] if classify_cache.get(f"schalen-displays|{im}") == "empty_dish"),
            None,
        )
        styled_existing = next(
            (im for im in d["images"] if classify_cache.get(f"schalen-displays|{im}") == "styled_dish"),
            None,
        )
        ref_rel = empty_existing or styled_existing or (d["images"][0] if d["images"] else "")
        ref_path = PUBLIC_DIR / ref_rel.lstrip("/")

        if empty_existing:
            prim_url = empty_existing
            reused_count += 1
        else:
            dest_p = PAIRS_DIR / f"{slug}-primary.webp"
            prim_url = f"/images/catalog-pairs/{dest_p.name}"
            prompt_p = (
                f"Luxury editorial studio product photograph of ONLY the empty bowl/display '{d['name']}' ({d['material']}) "
                f"from Image 1. Remove ALL candles, flowers, dried stems, and props completely so it is 100% EMPTY. "
                f"Preserve the exact shape, material, color, and finish. Clean warm off-white editorial background (#FAF7F2), "
                f"soft natural daylight, subtle shadow, 4:5 vertical studio framing."
            )
            wave_b_tasks.append((slug, "primary", dest_p, [ref_path], prompt_p))

        if styled_existing:
            hov_url = styled_existing
            reused_count += 1
        else:
            dest_h = PAIRS_DIR / f"{slug}-hover.webp"
            hov_url = f"/images/catalog-pairs/{dest_h.name}"
            prompt_h = (
                f"Luxury editorial studio product photograph of the EXACT bowl/display '{d['name']}' ({d['material']}) "
                f"from Image 1, artfully styled with luxury atelier botanicals (refined silk blossom accents, sculpted ceramic "
                f"or travertine sphere, and soft taper/atelier elements). Keep the bowl/display 100% identical in shape, color, "
                f"and texture to Image 1. Clean warm off-white editorial background (#FAF7F2), soft daylight, 4:5 vertical framing."
            )
            wave_b_tasks.append((slug, "hover", dest_h, [ref_path], prompt_h))

        pairs[slug] = {
            "category": "schalen-displays",
            "primary": prim_url,
            "hover": hov_url,
            "hover_label": "Gestyled",
        }

    # 3. Zijden bloemen (34 products): primary = solo bouquet (NO vase), hover = exact bouquet IN a real catalog vase!
    catalog_vase_slugs = [v["slug"] for v in vases]
    for idx, b in enumerate(bouquets):
        slug = b["slug"]
        solo_existing = next(
            (im for im in b["images"] if classify_cache.get(f"zijden-bloemen|{im}") == "bouquet_only"),
            None,
        )
        ref_rel = solo_existing or (b["images"][0] if b["images"] else "")
        ref_path = PUBLIC_DIR / ref_rel.lstrip("/")

        if solo_existing:
            prim_url = solo_existing
            reused_count += 1
        else:
            dest_p = PAIRS_DIR / f"{slug}-primary.webp"
            prim_url = f"/images/catalog-pairs/{dest_p.name}"
            prompt_p = (
                f"Luxury editorial studio product photograph of ONLY the hand-tied silk flower bouquet '{b['name']}' "
                f"({b['material']}) shown in Image 1. COMPLETELY REMOVE any vase, pot, or container — show ONLY the exact "
                f"flowers, blossoms, foliage, and cleanly bound natural stems standing/resting neatly on a soft warm off-white "
                f"studio surface (#FAF7F2) with soft natural daylight and subtle shadow. Reproduce the exact flower species, "
                f"colors, and fullness from Image 1. ZERO vase or container visible. 4:5 vertical studio framing."
            )
            wave_b_tasks.append((slug, "primary", dest_p, [ref_path], prompt_p))

        # Assign a REAL catalog vase from our 24 `vazen` (harmonious rotation / preferred_vase)
        chosen_vase_slug = b.get("preferred_vase")
        if not chosen_vase_slug or chosen_vase_slug not in vase_empty_map:
            chosen_vase_slug = catalog_vase_slugs[idx % len(catalog_vase_slugs)]
        vase_name, vase_empty_rel = vase_empty_map[chosen_vase_slug]
        vase_empty_path = PUBLIC_DIR / vase_empty_rel.lstrip("/")

        dest_h = PAIRS_DIR / f"{slug}-hover.webp"
        hov_url = f"/images/catalog-pairs/{dest_h.name}"
        prompt_h = (
            f"Luxury editorial studio product photograph placing the EXACT silk flower bouquet '{b['name']}' from Image 1 "
            f"inside the EXACT empty catalog vase '{vase_name}' from Image 2. "
            f"HARD FIDELITY RULES:\n"
            f"- Copy the vase from Image 2 100% faithfully (exact silhouette, color, glaze/glass material, rim, and proportions) — do NOT invent or alter the vase.\n"
            f"- Copy the exact flower species, colors, petal textures, and airy arrangement from Image 1.\n"
            f"- Naturally seat the stems inside the vase opening with realistic proportions.\n"
            f"- Clean warm off-white editorial studio background (#FAF7F2), soft natural daylight, subtle grounded shadow, 4:5 vertical composition."
        )
        wave_b_tasks.append((slug, "hover", dest_h, [ref_path, vase_empty_path], prompt_h))

        pairs[slug] = {
            "category": "zijden-bloemen",
            "primary": prim_url,
            "hover": hov_url,
            "hover_label": "In vaas",
            "hover_vase_slug": chosen_vase_slug,
            "hover_vase_name": vase_name,
        }

    print(f"[waveB] Executing {len(wave_b_tasks)} image generation tasks (6 workers, resumable)...", flush=True)
    failed: list[str] = []
    done_b = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        futs = {
            pool.submit(generate_webp_image, client, refs, prompt, dest): (slug, role, dest)
            for slug, role, dest, refs, prompt in wave_b_tasks
        }
        for fut in concurrent.futures.as_completed(futs):
            slug, role, dest = futs[fut]
            ok = fut.result()
            done_b += 1
            if ok:
                generated_count += 1
            else:
                failed.append(f"{slug}:{role}")
            if done_b % 10 == 0 or done_b == len(wave_b_tasks):
                print(f"[waveB] {done_b}/{len(wave_b_tasks)} complete (failed={len(failed)})", flush=True)

    if failed:
        print(f"[error] Failed generations: {failed}", flush=True)
        return 1

    # Write final JSON sorted by slug
    ordered = {k: pairs[k] for k in sorted(pairs.keys())}
    OUT_JSON.write_text(json.dumps(ordered, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Verify 100% of paths exist case-sensitively under public/
    missing: list[str] = []
    for slug, info in ordered.items():
        for field in ("primary", "hover"):
            rel = info[field].lstrip("/")
            full = PUBLIC_DIR / rel
            if not full.is_file() or full.name not in {p.name for p in full.parent.iterdir()}:
                missing.append(f"{slug}.{field}:{info[field]}")

    total_mb = sum(f.stat().st_size for f in PAIRS_DIR.glob("*.webp")) / (1024 * 1024)
    print("\n=== CURATION COMPLETE ===", flush=True)
    print(f"Total products mapped: {len(ordered)}", flush=True)
    print(f"Reused existing verified images: {reused_count}", flush=True)
    print(f"Generated/verified new WebP images: {generated_count}", flush=True)
    print(f"Missing paths: {len(missing)}", flush=True)
    print(f"Total catalog-pairs disk size: {total_mb:.2f} MB", flush=True)
    return 0 if not missing else 1


if __name__ == "__main__":
    sys.exit(main())
