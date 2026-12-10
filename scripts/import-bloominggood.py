#!/usr/bin/env python3
"""Import full BloomingGood Shopify catalog + images into Vera & Valeur webshop.

Outputs:
  - public/images/bloominggood/<slug>-<idx>.webp (max 1000px, WebP q=78, up to 4 images/product)
  - lib/bloominggood-catalog.json
"""
from __future__ import annotations

import concurrent.futures
import html
import json
import re
import sys
import time
from io import BytesIO
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlparse

import httpx
from PIL import Image, ImageOps

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_IMG_DIR = REPO_ROOT / "public" / "images" / "bloominggood"
OUT_JSON_PATH = REPO_ROOT / "lib" / "bloominggood-catalog.json"
PREMIUM_COPY_PATH = REPO_ROOT / "lib" / "premium-catalog-copy.json"
LOCAL_CACHE_DIR = Path(r"C:\BloomingGood")

BASE_URL = "https://bloominggood.nl"
MAX_IMAGES_PER_PRODUCT = 4
MAX_IMAGE_EDGE = 1000
WEBP_QUALITY = 78

HEADERS = {
    "Accept": "application/json,text/plain,*/*",
}


def premium_image_roles(slug: str, category: str, count: int) -> list[str]:
    """Return stable, content-led image roles for known premium products."""
    if slug == "kunstkerstboom":
        return ["vrijstaand", "in-interieur", "met-decoratie", "zonder-decoratie"][:count]
    if "kerstkrans" in slug or slug == "kunst-kerstkrans-klein":
        return ["vrijstaand", "aan-voordeur"][:count]
    if category == "vazen":
        special = {
            "vase-18": ["vrijstaand", "detail-glas", "detail-opening", "met-boeket"],
            "vase-23": ["vrijstaand"],
            "vase-44": ["vrijstaand", "in-interieur", "met-boeket"],
            "vase-54": ["vrijstaand", "detail-opening", "detail-ribben", "met-boeket"],
            "vase-55": ["vrijstaand", "detail-opening", "detail-textuur", "met-boeket"],
            "vase-56": ["vrijstaand", "detail-opening"],
            "vase-57": ["vrijstaand", "detail-relief", "bodemdetail"],
            "vase-58": ["vrijstaand", "bodemdetail"],
            "vase-59": ["vrijstaand", "detail-glazuur"],
        }
        return special.get(slug, ["vrijstaand", "in-interieur-1", "in-interieur-2", "met-boeket"])[:count]
    detail_fourth = {
        "kunstboeket-fw04", "kunstboeket-ss10", "kunstboeket-ss28",
        "kunstboeket-ss36", "kunstboeket-mc02", "kunstboeket-mc16",
        "kunstboeket-mc30", "zijden-boeket-mc-36", "kunstboeket-ss37",
        "kunstboeket-mc03",
    }
    roles = ["studio-compositie", "in-interieur", "studio-variant"]
    if count >= 4:
        roles.append("bloemdetail" if slug in detail_fourth else "alternatieve-presentatie")
    return roles[:count]

# Key collections used for accurate category & season tagging
TARGET_COLLECTIONS = [
    "vazen",
    "kerst-collectie",
    "fall-winter-collectie",
    "springsummer-collectie",
    "bestsellers",
]

COLOR_MAP: list[tuple[str, str, str]] = [
    ("wit", "Wit", "#F6F3EC"),
    ("ivoor", "Ivoor", "#F2ECE0"),
    ("creme", "Crème", "#EAE2D3"),
    ("crème", "Crème", "#EAE2D3"),
    ("beige", "Beige", "#D8C8B4"),
    ("zand", "Zand", "#D1BE9E"),
    ("taupe", "Taupe", "#A89888"),
    ("roze", "Roze", "#D8A5AC"),
    ("blush", "Blush", "#E3BDC2"),
    ("lila", "Lila", "#BBA6C8"),
    ("paars", "Paars", "#7D5B8C"),
    ("rood", "Rood", "#A83B3E"),
    ("bordeaux", "Bordeaux", "#6D2832"),
    ("oranje", "Oranje", "#D47342"),
    ("terracotta", "Terracotta", "#B86B4B"),
    ("koraal", "Koraal", "#D97A6C"),
    ("geel", "Geel", "#DFB858"),
    ("goud", "Goud", "#C6A462"),
    ("groen", "Groen", "#6F8871"),
    ("salie", "Saliegroen", "#95A894"),
    ("blauw", "Blauw", "#55749B"),
    ("zwart", "Zwart", "#2A2624"),
    ("bruin", "Bruin", "#7A5842"),
    ("glas", "Helder glas", "#DCE4E6"),
]


def fetch_json(client: httpx.Client, url: str, *, max_retries: int = 3, optional: bool = False) -> dict[str, Any]:
    """Fetch JSON from Shopify with polite Retry-After handling."""
    for attempt in range(max_retries):
        resp = client.get(url)
        if resp.status_code == 200:
            return resp.json()
        if resp.status_code == 429:
            if optional and attempt >= 1:
                print(f"[skip] 429 on optional {url}, falling back to product tags/titles", flush=True)
                return {}
            retry_after = resp.headers.get("Retry-After")
            wait_s = min(float(retry_after) + 1.0, 65.0) if retry_after and not optional else 5.0
            print(f"[rate-limit] 429 on {url} — sleeping {wait_s:.0f}s (attempt {attempt + 1}/{max_retries})", flush=True)
            time.sleep(wait_s)
            continue
        if resp.status_code == 404:
            return {}
        print(f"[warn] HTTP {resp.status_code} on {url}", flush=True)
        time.sleep(2.0)
    if optional:
        return {}
    raise RuntimeError(f"Failed to fetch {url} after {max_retries} attempts")


def clean_slug(raw: str) -> str:
    s = raw.strip().lower()
    s = re.sub(r"\bblooming[-\s]?good\b", "", s)
    s = re.sub(r"\bgood-", "", s)
    s = re.sub(r"-good\b", "", s)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    s = re.sub(r"-{2,}", "-", s)
    return s or "product"


def strip_supplier_brand(text: str) -> str:
    """Remove all BloomingGood / GOOD supplier branding cleanly from Dutch text."""
    if not text:
        return ""
    cleaned = text
    patterns = [
        r"(?i)blooming\s*good['’]?s?",
        r"(?i)bloominggood\.nl",
        r"(?i)bloominggood",
        r"(?i)\bby\s+good\b",
        r"(?i)\bvan\s+good\b",
        r"\bGOOD\b",
        r"(?i)\bGood\s+(?=(?:FW|SS|XM|KR|V|B|M|A|L|S|W|H|K|KB)?[\.\-_]?\d)",
    ]
    for pat in patterns:
        cleaned = re.sub(pat, "", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned)
    cleaned = re.sub(r"\s+([,.;:!?])", r"\1", cleaned)
    cleaned = re.sub(r"^[\s\-–—|:]+|[\s\-–—|:]+$", "", cleaned)
    return cleaned.strip()


def clean_html_description(body_html: str) -> str:
    if not body_html:
        return ""
    # Replace block endings with spaces/newlines
    text = re.sub(r"(?i)<br\s*/?>", " ", body_html)
    text = re.sub(r"(?i)</(p|div|li|h[1-6])>", " ", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    text = strip_supplier_brand(text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > 480:
        cut = text[:480].rsplit(".", 1)[0]
        text = (cut + ".") if len(cut) > 120 else (text[:477].rstrip() + "...")
    return text


def parse_height_cm(title: str, desc: str, category: str) -> int:
    combined = f"{title} {desc}"
    # Look for explicit hoogte / H / cm patterns
    m = re.search(r"(?i)(?:hoogte|hoog|h\.?)\s*[:=]?\s*(\d{2,3})\s*cm", combined)
    if not m:
        m = re.search(r"(?i)\b(\d{2,3})\s*cm\b", combined)
    if m:
        val = int(m.group(1))
        if 8 <= val <= 240:
            return val
    defaults = {
        "vazen": 32,
        "zijden-bloemen": 55,
        "seizoenscollectie": 54,
        "botanicals": 82,
        "schalen-displays": 14,
    }
    return defaults.get(category, 45)


def infer_season(
    handle: str,
    title: str,
    tags: list[str],
    collections: set[str],
) -> Optional[str]:
    blob = f"{handle} {title} {' '.join(tags)}".lower()
    if "kerst-collectie" in collections or any(k in blob for k in ("kerst", "christmas", "xmas", "amaryllis")):
        return "kerst"
    if any(k in blob for k in ("winter", "sneeuw", "dennen")):
        return "winter"
    if any(k in blob for k in ("herfst", "autumn")):
        return "herfst"
    if "fall-winter-collectie" in collections or re.search(r"\bfw[\s\-_]?\d+", blob):
        return "herfst"
    if any(k in blob for k in ("lente", "voorjaar", "spring", "tulp", "bloesem", "paas")):
        return "lente"
    if any(k in blob for k in ("zomer", "summer", "zonnebloem")):
        return "zomer"
    if "springsummer-collectie" in collections or re.search(r"\bss[\s\-_]?\d+", blob):
        return "lente"
    return None


def infer_category(
    handle: str,
    title: str,
    product_type: str,
    tags: list[str],
    collections: set[str],
    season: Optional[str],
) -> str:
    blob = f"{handle} {title} {product_type} {' '.join(tags)}".lower()

    # Skip/reclassify bowls & displays first
    if any(k in blob for k in ("schaal", "schalen", "plateau", "voetschaal", "display", "tray")):
        if "boeket" not in blob:
            return "schalen-displays"

    # Vases & pots (exclude bouquets that merely mention "inclusief vaas" or "met vaas")
    is_bouquet = any(k in blob for k in ("boeket", "bloemstuk", "veldboeket", "kunstboeket"))
    if ("vazen" in collections or any(k in blob for k in ("vaas", "vazen", "kruik", "bloempot"))) and not is_bouquet:
        return "vazen"

    # Botanicals: standalone branches, blossoms, magnolia, plants, trees
    if (
        "bloesems" in collections
        or "magnolias" in collections
        or any(k in blob for k in ("bloesemtak", "magnolia", "kunstplant", "kunstboom", "olijfboom", "takken", "losse tak"))
    ) and not is_bouquet:
        return "botanicals"

    # Seasonal collection: Kerst items + Fall/Winter & explicit seasonal specials
    if "kerst-collectie" in collections or season in ("kerst", "winter", "herfst"):
        return "seizoenscollectie"

    return "zijden-bloemen"


def infer_material(category: str, title: str, desc: str) -> tuple[str, str]:
    blob = f"{title} {desc}".lower()
    if category == "vazen":
        if "glas" in blob or "glazen" in blob:
            return ("Mondgeblazen glas", "Glas")
        if "travertin" in blob or "travertijn" in blob:
            return ("Natuursteen travertin", "Travertin")
        if "messing" in blob or "goud" in blob or "metaal" in blob:
            return ("Geborsteld messing", "Messing")
        return ("Handgeglazuurd keramiek", "Keramiek")
    if category == "schalen-displays":
        if "travertin" in blob or "travertijn" in blob:
            return ("Natuursteen travertin", "Travertin")
        if "messing" in blob or "metaal" in blob:
            return ("Messing & keramiek", "Messing")
        return ("Sculpturaal keramiek", "Keramiek")
    if category == "botanicals":
        return ("Real-touch botanical", "Botanical")
    return ("Zijde & real-touch botanicals", "Zijde")


def infer_colors(title: str, tags: list[str], desc: str) -> list[dict[str, str]]:
    blob = f"{title} {' '.join(tags)} {desc[:180]}".lower()
    found: list[dict[str, str]] = []
    seen: set[str] = set()
    for needle, label, hex_code in COLOR_MAP:
        if re.search(rf"\b{re.escape(needle)}", blob) and label not in seen:
            seen.add(label)
            found.append({"name": label, "hex": hex_code})
            if len(found) >= 3:
                break
    if not found:
        found.append({"name": "Naturel", "hex": "#DDD3C5"})
    return found


def load_local_cache_index() -> tuple[list[dict[str, Any]], dict[str, Path]]:
    """Index C:\\BloomingGood\\images.json and C:\\BloomingGood\\downloads."""
    entries: list[dict[str, Any]] = []
    local_files: dict[str, Path] = {}
    ij = LOCAL_CACHE_DIR / "images.json"
    if ij.is_file():
        try:
            data = json.loads(ij.read_text(encoding="utf-8"))
            if isinstance(data, list):
                entries = data
        except Exception as exc:
            print(f"[warn] Could not read {ij}: {exc}", flush=True)

    dl = LOCAL_CACHE_DIR / "downloads"
    if dl.is_dir():
        for f in dl.rglob("*"):
            if f.is_file():
                local_files[f.name.lower()] = f
    return entries, local_files


def normalize_img_url(url: str) -> str:
    if url.startswith("//"):
        url = "https:" + url
    # Request 1200px width from Shopify CDN when possible to speed up downloads
    if "cdn/shop/" in url or "cdn.shopify.com" in url:
        if "width=" not in url:
            sep = "&" if "?" in url else "?"
            url = f"{url}{sep}width=1200"
    return url


def download_and_convert_webp(
    src_url: str,
    dest_path: Path,
    local_files: dict[str, Path],
) -> bool:
    """Download (or reuse local cached file) and convert to optimized WebP <= 1000px."""
    if dest_path.is_file() and dest_path.stat().st_size > 1000:
        return True

    raw: Optional[bytes] = None
    # Check local C:\BloomingGood\downloads cache by filename
    parsed_name = Path(urlparse(src_url).path).name.lower()
    if parsed_name in local_files:
        try:
            raw = local_files[parsed_name].read_bytes()
        except Exception:
            raw = None

    if raw is None:
        url = normalize_img_url(src_url)
        for attempt in range(3):
            try:
                with httpx.Client(timeout=25.0, follow_redirects=True, headers=HEADERS) as c:
                    r = c.get(url)
                    if r.status_code == 200 and len(r.content) > 500:
                        raw = r.content
                        break
                    if r.status_code == 429:
                        time.sleep(3.0 * (attempt + 1))
            except Exception:
                time.sleep(1.5 * (attempt + 1))

    if not raw:
        return False

    try:
        img = Image.open(BytesIO(raw))
        img = ImageOps.exif_transpose(img).convert("RGB")
        if max(img.size) > MAX_IMAGE_EDGE:
            img.thumbnail((MAX_IMAGE_EDGE, MAX_IMAGE_EDGE), Image.Resampling.LANCZOS)
        # Strip EXIF metadata completely
        clean = Image.frombytes(img.mode, img.size, img.tobytes())
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        clean.save(dest_path, format="WEBP", quality=WEBP_QUALITY, method=4)
        return True
    except Exception as exc:
        print(f"[warn] Failed converting {src_url} -> {dest_path.name}: {exc}", flush=True)
        return False


def main() -> int:
    OUT_IMG_DIR.mkdir(parents=True, exist_ok=True)
    premium_copy: dict[str, dict[str, Any]] = (
        json.loads(PREMIUM_COPY_PATH.read_text(encoding="utf-8"))
        if PREMIUM_COPY_PATH.is_file()
        else {}
    )
    cache_entries, local_files = load_local_cache_index()
    print(f"[info] Local cache: {len(cache_entries)} images.json entries, {len(local_files)} downloaded files", flush=True)

    client = httpx.Client(timeout=30.0, follow_redirects=True, headers=HEADERS)

    # 1. Fetch ALL products from Shopify /products.json
    raw_products: list[dict[str, Any]] = []
    page = 1
    while True:
        data = fetch_json(client, f"{BASE_URL}/products.json?limit=250&page={page}")
        batch = data.get("products") or []
        if not batch:
            break
        raw_products.extend(batch)
        print(f"[fetch] products.json page {page}: {len(batch)} products (total {len(raw_products)})", flush=True)
        if len(batch) < 250:
            break
        page += 1
        time.sleep(2.5)

    # 2. Fetch collection memberships for key collections (for accurate category & seasonal tagging)
    handle_to_collections: dict[str, set[str]] = {}
    for col in TARGET_COLLECTIONS:
        time.sleep(3.0)
        try:
            cdata = fetch_json(client, f"{BASE_URL}/collections/{col}/products.json?limit=250", max_retries=2, optional=True)
            cprods = cdata.get("products") or []
            for p in cprods:
                h = p.get("handle", "")
                if h:
                    handle_to_collections.setdefault(h, set()).add(col)
            print(f"[collection] {col}: {len(cprods)} products", flush=True)
        except Exception as exc:
            print(f"[warn] Skipping collection {col}: {exc}", flush=True)

    client.close()

    # 3. Cross-check C:\BloomingGood\images.json so no product/image is missed
    by_handle: dict[str, dict[str, Any]] = {p["handle"]: p for p in raw_products if p.get("handle")}
    extra_images_by_handle: dict[str, list[str]] = {}
    for entry in cache_entries:
        container = str(entry.get("_container") or "")
        img_url = str(entry.get("product-card--image") or "")
        m = re.search(r"/products/([^/?#]+)", container)
        if m and img_url:
            h = m.group(1).strip()
            extra_images_by_handle.setdefault(h, []).append(img_url)
            if h not in by_handle:
                # Synthesize minimal product entry if not in products.json
                by_handle[h] = {
                    "handle": h,
                    "title": h.replace("-", " ").title(),
                    "product_type": "",
                    "tags": [],
                    "body_html": "",
                    "variants": [{"title": "Standaard", "price": "79.00", "sku": h.upper(), "available": True}],
                    "images": [{"src": img_url}],
                }

    # Filter out non-floral / non-product items (e.g. gift cards, spoons, bags, merchandise)
    skip_keywords = (
        "cadeaubon",
        "giftcard",
        "gift card",
        "verzend",
        "t-shirt",
        "hoodie",
        "merchandise",
        "sample-sale-ticket",
        "lepelset",
        "lepelclub",
        "spoons",
        "bag-",
        "good bag",
        "atelier tas",
    )
    skip_regex = re.compile(r"(?i)\b(?:spoons?|lepel(?:set|club)?|bags?|tas(?:sen)?)\b")

    # 4. Build download tasks and catalog records
    used_slugs: set[str] = set()
    prepared: list[tuple[dict[str, Any], list[tuple[str, Path, str]]]] = []

    for handle, prod in by_handle.items():
        raw_title = str(prod.get("title") or handle)
        if (
            any(k in handle.lower() or k in raw_title.lower() for k in skip_keywords)
            or skip_regex.search(handle)
            or skip_regex.search(raw_title)
        ):
            continue

        # Ensure unique clean lowercase slug
        base_slug = clean_slug(handle)
        slug = base_slug
        suffix = 2
        while slug in used_slugs:
            slug = f"{base_slug}-{suffix}"
            suffix += 1
        used_slugs.add(slug)

        cols = handle_to_collections.get(handle, set())
        tags_raw = prod.get("tags") or []
        tags = [str(t).strip() for t in (tags_raw.split(",") if isinstance(tags_raw, str) else tags_raw) if str(t).strip()]
        # Clean supplier brand from tags too
        clean_tags = [strip_supplier_brand(t) for t in tags]
        clean_tags = [t for t in clean_tags if t]

        name = strip_supplier_brand(raw_title) or raw_title
        desc = clean_html_description(str(prod.get("body_html") or ""))
        season = infer_season(handle, name, clean_tags, cols)
        category = infer_category(handle, name, str(prod.get("product_type") or ""), clean_tags, cols, season)
        height_cm = parse_height_cm(name, desc, category)
        material_label, material_type = infer_material(category, name, desc)
        colors = infer_colors(name, clean_tags, desc)

        if not desc:
            if category == "vazen":
                desc = f"{name} — tijdloze vaas uit de Vera & Valeur collectie, vervaardigd uit {material_label.lower()}."
            elif category == "seizoenscollectie":
                desc = f"{name} — rijk seizoensstuk met blijvende zijden bloemen en natuurlijke uitstraling."
            else:
                desc = f"{name} — met de hand samengesteld zijden bloemstuk uit het Vera & Valeur atelier."

        premium = premium_copy.get(slug, {})
        name = str(premium.get("name") or name)
        desc = str(premium.get("description") or desc)
        height_cm = float(premium.get("height_cm", height_cm))
        material_label = material_label.replace(" & ", " en ")

        # Parse variants & price in euro cents
        variants_out: list[dict[str, Any]] = []
        prices: list[int] = []
        for v in prod.get("variants") or []:
            try:
                p_cents = int(round(float(v.get("price") or 0) * 100))
            except (TypeError, ValueError):
                p_cents = 0
            if p_cents > 0:
                prices.append(p_cents)
            variants_out.append(
                {
                    "title": strip_supplier_brand(str(v.get("title") or "Standaard")) or "Standaard",
                    "price": p_cents,
                    "sku": str(v.get("sku") or ""),
                    "available": bool(v.get("available", True)),
                }
            )
        price_cents = min(prices) if prices else 7900

        # Gather up to MAX_IMAGES_PER_PRODUCT unique image URLs
        img_urls: list[str] = []
        for im in prod.get("images") or []:
            src = im.get("src") if isinstance(im, dict) else str(im)
            if src and src not in img_urls:
                img_urls.append(src)
        for src in extra_images_by_handle.get(handle, []):
            if src and src not in img_urls:
                img_urls.append(src)

        selected_urls = img_urls[:MAX_IMAGES_PER_PRODUCT]
        if not selected_urls:
            continue

        img_jobs: list[tuple[str, Path, str]] = []
        image_roles = premium_image_roles(slug, category, len(selected_urls))
        asset_stem = str(premium.get("asset_stem") or slug)
        for idx, (url, role) in enumerate(zip(selected_urls, image_roles, strict=True), start=1):
            fname = f"{asset_stem}-{role}.webp" if premium else f"{slug}-{idx}.webp"
            dest = OUT_IMG_DIR / fname
            public_url = f"/images/bloominggood/{fname}"
            img_jobs.append((url, dest, public_url))

        record = {
            "slug": slug,
            "name": name,
            "category": category,
            "season": season,
            "price": price_cents,
            "height_cm": height_cm,
            "material_label": material_label,
            "material_type": material_type,
            "description": desc,
            "images": [],  # populated after verified download
            "variants": variants_out,
            "colors": colors,
            "tags": clean_tags[:12],
            "bestseller": "bestsellers" in cols,
            "collections": sorted(cols),
        }
        prepared.append((record, img_jobs))

    # 5. Download & optimize all WebP images in parallel
    all_jobs: list[tuple[str, Path]] = []
    for _, img_jobs in prepared:
        for url, dest, _ in img_jobs:
            all_jobs.append((url, dest))

    print(f"[download] Processing {len(all_jobs)} images across {len(prepared)} products...", flush=True)
    ok_map: dict[Path, bool] = {}
    done_count = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        future_to_dest = {
            pool.submit(download_and_convert_webp, url, dest, local_files): dest
            for url, dest in all_jobs
        }
        for fut in concurrent.futures.as_completed(future_to_dest):
            dest = future_to_dest[fut]
            ok_map[dest] = bool(fut.result())
            done_count += 1
            if done_count % 50 == 0 or done_count == len(all_jobs):
                print(f"[download] {done_count}/{len(all_jobs)} done", flush=True)

    # 6. Assemble verified catalog (only products with >= 1 verified local WebP image)
    final_catalog: list[dict[str, Any]] = []
    for record, img_jobs in prepared:
        verified_urls = [pub for _, dest, pub in img_jobs if ok_map.get(dest) and dest.is_file()]
        if not verified_urls:
            continue
        record["images"] = verified_urls
        final_catalog.append(record)

    # Sort cleanly: bestsellers first, then category, then name
    final_catalog.sort(key=lambda r: (not r["bestseller"], r["category"], r["name"].lower()))

    OUT_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON_PATH.write_text(
        json.dumps(final_catalog, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    # Summary stats
    by_cat: dict[str, int] = {}
    by_season: dict[str, int] = {}
    total_imgs = 0
    for item in final_catalog:
        by_cat[item["category"]] = by_cat.get(item["category"], 0) + 1
        if item["season"]:
            by_season[item["season"]] = by_season.get(item["season"], 0) + 1
        total_imgs += len(item["images"])

    total_bytes = sum(f.stat().st_size for f in OUT_IMG_DIR.glob("*.webp"))
    print("\n=== IMPORT COMPLETE ===", flush=True)
    print(f"Products: {len(final_catalog)}", flush=True)
    print(f"By category: {by_cat}", flush=True)
    print(f"By season: {by_season}", flush=True)
    print(f"Total verified WebP images: {total_imgs}", flush=True)
    print(f"Total disk size: {total_bytes / (1024 * 1024):.2f} MB", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
