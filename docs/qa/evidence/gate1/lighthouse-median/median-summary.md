# Lighthouse mobile verification — 5 runs per route

Base: `http://127.0.0.1:5174` · preset: Lighthouse mobile: 390x844 @3x, simulate throttling, default mobile network/CPU · generated 2026-12-01T08:57:14.718Z

| Route | Metric | Median | Min | Max | Spread | Target | Verdict (median) |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| http://127.0.0.1:5174/ | performance | 86.000 | 74.000 | 92.000 | 18.000 | >= 90 | FAIL |
| http://127.0.0.1:5174/ | largest-contentful-paint | 3095.726 | 3006.969 | 3170.242 | 163.273 | <= 2500ms | FAIL |
| http://127.0.0.1:5174/ | total-blocking-time | 356.000 | 147.000 | 772.000 | 625.000 | <= 200ms | FAIL |
| http://127.0.0.1:5174/ | cumulative-layout-shift | 0.000 | 0.000 | 0.013 | 0.013 | <= 0.1 | PASS |
| http://127.0.0.1:5174/platform | performance | 94.000 | 66.000 | 95.000 | 29.000 | >= 90 | PASS |
| http://127.0.0.1:5174/platform | largest-contentful-paint | 3023.390 | 2997.973 | 3544.376 | 546.403 | <= 2500ms | FAIL |
| http://127.0.0.1:5174/platform | total-blocking-time | 66.000 | 22.000 | 1219.000 | 1197.000 | <= 200ms | PASS |
| http://127.0.0.1:5174/platform | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |
| http://127.0.0.1:5174/catalog | performance | 95.000 | 87.000 | 100.000 | 13.000 | >= 90 | PASS |
| http://127.0.0.1:5174/catalog | largest-contentful-paint | 960.730 | 907.682 | 2975.282 | 2067.600 | <= 2500ms | PASS |
| http://127.0.0.1:5174/catalog | total-blocking-time | 31.000 | 10.000 | 501.135 | 491.135 | <= 200ms | PASS |
| http://127.0.0.1:5174/catalog | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |

Raw per-run LHR files: `docs/qa/evidence/gate1/lighthouse-median/`.
