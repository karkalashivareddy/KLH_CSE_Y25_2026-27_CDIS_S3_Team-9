"""Read-only decode and inventory audit for the release media snapshot."""

import hashlib
import json
import re
import subprocess
from collections import Counter, defaultdict
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
WEB = ROOT / "apps" / "web"
PUBLIC = WEB / "public"
inventory = json.loads((ROOT / "docs/assets/product-image-inventory.json").read_text(encoding="utf-8"))
mapping = json.loads((WEB / "src/assets/mappedProductMedia.json").read_text(encoding="utf-8"))
errors = []
decoded = []
primary_hashes = defaultdict(list)
perceptual = {}
classes = Counter()
missing_provenance = []
missing_alt = []
gallery_count = 0
register = []
seed = (ROOT / "scripts/seed-full-demo-catalog.sql").read_text(encoding="utf-8")
seed_products = {sku: {"productId": product_id, "productName": name, "categoryId": category_id}
                 for product_id, sku, name, category_id in re.findall(
                     r"\('([0-9a-f-]{36})','(CR-[^']+)','([^']+)','[^']+','[^']+','[^']+','([0-9a-f-]{36})'",
                     seed)}
development_seed = (ROOT / "scripts/seed-development-catalog.sql").read_text(encoding="utf-8")
development_category_names = {10: "Desk accessories", 20: "Travel essentials"}
development_products = {
    sku: {"productName": name, "categoryName": development_category_names[int(category)]}
    for sku, name, category in re.findall(
        r"\('(CR-[^']+)','([^']+)','[^']+','[^']+',\s*[0-9.]+,\s*(\d+),\s*\d+\)",
        development_seed)}
near_duplicate_visual_reviews = {
    "CR-07-02-03": "Visually reviewed 2026-12-31 against CR-12-01-02: a ruled weekly planner, distinct from the blank sketchbook; similar staging caused the dHash heuristic hit.",
    "CR-12-01-02": "Visually reviewed 2026-12-31 against CR-07-02-03: a blank sketchbook, distinct from the ruled weekly planner; similar staging caused the dHash heuristic hit.",
}

for product in inventory["products"]:
    sku = product["productCode"]
    media = mapping.get(sku)
    if not media:
        errors.append(f"{sku}: manifest mapping missing")
        continue
    classes[product["mediaStatus"]] += 1
    gallery_count += bool(media.get("gallery"))
    if media.get("sourceStatus") != product["mediaStatus"]:
        errors.append(f"{sku}: media class mismatch")
    if not media.get("sourceProvenance"):
        missing_provenance.append(sku)
    if not media.get("alt"):
        missing_alt.append(sku)
    register.append({
        "sku": sku,
        "productId": seed_products.get(sku, {}).get("productId"),
        "productName": seed_products.get(sku, {}).get("productName") or re.split(r"\s+[—–-]\s+", media.get("alt", ""))[0],
        "categoryId": seed_products.get(sku, {}).get("categoryId"),
        "developmentSeedCategory": development_products.get(sku, {}).get("categoryName"),
        "primary": media.get("primary"),
        "gallery": media.get("gallery", []),
        "mediaClass": media.get("sourceStatus"),
        "generated": media.get("sourceStatus", "").startswith("generated-"),
        "provenance": media.get("sourceProvenance"),
        "license": "Pexels License (source assertion; current legal review pending)" if media.get("sourceStatus") == "licensed-product-type-photo" else None,
        "attributionRequirements": "Review source terms per SKU" if media.get("sourceStatus") == "licensed-product-type-photo" else None,
        "visualVerification": near_duplicate_visual_reviews.get(sku, "pending-current-release-review"),
        "browserRendering": "not-verified",
        "files": [],
    })
    for entry in product["files"]:
        relative = entry["src"]
        target = (PUBLIC / relative.lstrip("/")).resolve()
        if not target.is_relative_to(PUBLIC.resolve()) or not target.is_file():
            errors.append(f"{sku} {entry['role']}: missing or escaped asset")
            continue
        data = target.read_bytes()
        sha = hashlib.sha256(data).hexdigest()
        if len(data) != entry["bytes"] or sha != entry["sha256"]:
            errors.append(f"{sku} {entry['role']}: inventory byte/hash mismatch")
        try:
            with Image.open(target) as image:
                image.load()
                width, height = image.size
                kind = image.format
                if kind != "WEBP":
                    errors.append(f"{sku} {entry['role']}: unexpected format {kind}")
                if entry["role"].endswith("px") and width != int(entry["role"][:-2]):
                    errors.append(f"{sku} {entry['role']}: width {width} differs from role")
                if entry["role"] == "primary":
                    primary_hashes[sha].append(sku)
                    gray = image.convert("L").resize((9, 8))
                    pixels = list(gray.get_flattened_data())
                    perceptual[sku] = sum((pixels[y * 9 + x] > pixels[y * 9 + x + 1]) << (y * 8 + x)
                                          for y in range(8) for x in range(8))
                decoded.append({"sku": sku, "role": entry["role"], "width": width,
                                "height": height, "bytes": len(data), "sha256": sha})
                register[-1]["files"].append({"role": entry["role"], "path": relative,
                    "width": width, "height": height, "bytes": len(data), "format": kind,
                    "sha256": sha, "dhash": f"{perceptual[sku]:016x}" if entry["role"] == "primary" else None})
        except Exception as exc:
            errors.append(f"{sku} {entry['role']}: decode failed ({type(exc).__name__})")

skus = list(perceptual)
near = [{"left": left, "right": right, "distance": (perceptual[left] ^ perceptual[right]).bit_count()}
        for index, left in enumerate(skus) for right in skus[index + 1:]
        if (perceptual[left] ^ perceptual[right]).bit_count() <= 7]
report = {
    "sourceCommit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
    "inventoryProducts": len(inventory["products"]),
    "mappedProducts": len(mapping),
    "decodedFiles": len(decoded),
    "mediaClasses": classes,
    "nonemptyGalleries": gallery_count,
    "missingProvenance": missing_provenance,
    "missingAlt": missing_alt,
    "exactPrimaryDuplicateGroups": [group for group in primary_hashes.values() if len(group) > 1],
    "nearPrimaryDuplicatePairs": near,
    "errors": errors,
    "decoded": decoded,
}
output = ROOT / "docs/release/media-file-audit-20261231.json"
output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
(ROOT / "docs/release/media-sku-register-20261231.json").write_text(
    json.dumps({"sourceCommit": report["sourceCommit"], "products": register}, indent=2) + "\n", encoding="utf-8")
print(f"products={len(inventory['products'])} decoded={len(decoded)} errors={len(errors)} "
      f"exact_groups={len(report['exactPrimaryDuplicateGroups'])} near_pairs={len(near)} "
      f"galleries={gallery_count} provenance_missing={len(missing_provenance)} alt_missing={len(missing_alt)}")
raise SystemExit(bool(errors))
