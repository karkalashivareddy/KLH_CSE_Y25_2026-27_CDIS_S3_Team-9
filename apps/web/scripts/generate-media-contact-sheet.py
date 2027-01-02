"""Build a read-only, local HTML contact sheet from the audited SKU register."""

import html
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
register = json.loads((ROOT / "docs/release/media-sku-register-20261231.json").read_text(encoding="utf-8"))
groups = defaultdict(list)
for product in register["products"]:
    parts = product["sku"].split("-")
    group = parts[1] if len(parts) > 2 and parts[1].isdigit() else "legacy"
    groups[group].append(product)

sections = []
for group, products in sorted(groups.items()):
    cards = []
    for item in products:
        source = "../../apps/web/public" + item["primary"]
        code = html.escape(item["sku"])
        name = html.escape(item["productName"] or "Name unavailable")
        media_class = html.escape(item["mediaClass"] or "unknown")
        cards.append(f'<article><img loading="lazy" src="{html.escape(source, quote=True)}" alt="{name}">'
                     f'<strong>{code}</strong><span>{name}</span><small>{media_class}</small>'
                     '<label>Review <select aria-label="Visual review for ' + code + '">'
                     '<option>Pending</option><option>Correct</option><option>Mismatch</option>'
                     '<option>Needs license review</option></select></label></article>')
    sections.append(f'<section><h2>Category {html.escape(group)} — {len(products)} SKUs</h2>'
                    f'<div class="grid">{"".join(cards)}</div></section>')

page = '''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>CloudResilience media contact sheet</title><style>
body{font:14px system-ui,sans-serif;background:#f3f1eb;color:#17362d;margin:0;padding:2rem}
h1,h2{font-family:Georgia,serif}h2{border-bottom:1px solid #bda986;padding-bottom:.4rem;margin-top:2.5rem}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}
article{background:white;border:1px solid #d4d0c5;border-radius:8px;padding:8px;display:grid;gap:4px;align-content:start}
img{width:100%;aspect-ratio:1;object-fit:contain;background:#eee9df}span,small{overflow-wrap:anywhere}
small{color:#56665d}label{display:grid;gap:4px;margin-top:4px}select{max-width:100%}
@media print{body{padding:0}.grid{grid-template-columns:repeat(5,1fr)}article{break-inside:avoid}select{display:none}}
</style><h1>CloudResilience media contact sheet</h1>
<p>304 SKU primary images. Product type photos are representative; generated images are fictional. Review selections on this local page are not saved or evidence of approval. See the SKU register for hashes and provenance.</p>
''' + "".join(sections) + "</html>\n"
output = ROOT / "docs/release/media-contact-sheet-20261231.html"
output.write_text(page, encoding="utf-8")
print(f"{output}: {sum(map(len, groups.values()))} product cards in {len(groups)} groups")
