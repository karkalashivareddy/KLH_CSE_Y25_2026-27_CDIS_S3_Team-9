# Lighthouse mobile verification — 5 runs per route

Base: `http://127.0.0.1:5174` · preset: Lighthouse mobile: 390x844 @3x, simulate throttling, default mobile network/CPU · generated 2026-11-30T17:28:51.869Z

| Route | Metric | Median | Min | Max | Spread | Target | Verdict (median) |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| http://127.0.0.1:5174/ | performance | 62.000 | 57.000 | 77.000 | 20.000 | >= 90 | FAIL |
| http://127.0.0.1:5174/ | largest-contentful-paint | 3889.814 | 3619.520 | 4047.943 | 428.423 | <= 2500ms | FAIL |
| http://127.0.0.1:5174/ | total-blocking-time | 1460.373 | 509.996 | 3801.437 | 3291.441 | <= 200ms | FAIL |
| http://127.0.0.1:5174/ | cumulative-layout-shift | 0.013 | 0.000 | 0.013 | 0.013 | <= 0.1 | PASS |
| http://127.0.0.1:5174/platform | performance | 69.000 | 67.000 | 80.000 | 13.000 | >= 90 | FAIL |
| http://127.0.0.1:5174/platform | largest-contentful-paint | 3430.080 | 3307.240 | 3827.498 | 520.257 | <= 2500ms | FAIL |
| http://127.0.0.1:5174/platform | total-blocking-time | 819.375 | 491.500 | 1166.500 | 675.000 | <= 200ms | FAIL |
| http://127.0.0.1:5174/platform | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |
| http://127.0.0.1:5174/catalog | performance | 81.000 | 76.000 | 84.000 | 8.000 | >= 90 | FAIL |
| http://127.0.0.1:5174/catalog | largest-contentful-paint | 1049.353 | 1041.913 | 1093.572 | 51.658 | <= 2500ms | PASS |
| http://127.0.0.1:5174/catalog | total-blocking-time | 809.488 | 642.543 | 1172.214 | 529.671 | <= 200ms | FAIL |
| http://127.0.0.1:5174/catalog | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |

Raw per-run LHR files: `docs/qa/evidence/gate1/lighthouse-median/`.
