# Lighthouse mobile verification — 5 runs per route

Base: `http://127.0.0.1:5174` · preset: Lighthouse mobile: 390x844 @3x, simulate throttling, default mobile network/CPU · generated 2026-12-01T08:41:04.109Z

| Route | Metric | Median | Min | Max | Spread | Target | Verdict (median) |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| http://127.0.0.1:5174/ | performance | 67.000 | 65.000 | 82.000 | 17.000 | >= 90 | FAIL |
| http://127.0.0.1:5174/ | largest-contentful-paint | 3372.392 | 3133.339 | 3524.704 | 391.365 | <= 2500ms | FAIL |
| http://127.0.0.1:5174/ | total-blocking-time | 1295.499 | 456.932 | 1498.680 | 1041.747 | <= 200ms | FAIL |
| http://127.0.0.1:5174/ | cumulative-layout-shift | 0.013 | 0.000 | 0.013 | 0.013 | <= 0.1 | PASS |
| http://127.0.0.1:5174/platform | performance | 70.000 | 66.000 | 75.000 | 9.000 | >= 90 | FAIL |
| http://127.0.0.1:5174/platform | largest-contentful-paint | 3624.080 | 3315.854 | 3857.113 | 541.259 | <= 2500ms | FAIL |
| http://127.0.0.1:5174/platform | total-blocking-time | 815.319 | 645.374 | 1211.653 | 566.279 | <= 200ms | FAIL |
| http://127.0.0.1:5174/platform | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |
| http://127.0.0.1:5174/catalog | performance | 85.000 | 74.000 | 98.000 | 24.000 | >= 90 | FAIL |
| http://127.0.0.1:5174/catalog | largest-contentful-paint | 1088.182 | 969.884 | 3191.537 | 2221.653 | <= 2500ms | PASS |
| http://127.0.0.1:5174/catalog | total-blocking-time | 594.195 | 110.500 | 823.000 | 712.500 | <= 200ms | FAIL |
| http://127.0.0.1:5174/catalog | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |

Raw per-run LHR files: `docs/qa/evidence/gate1/lighthouse-median/`.
