# Lighthouse mobile verification — 5 runs per route

Base: `http://127.0.0.1:5177` · preset: Lighthouse mobile: 390x844 @3x, simulate throttling, default mobile network/CPU · generated 2026-12-05T15:27:31.708Z

| Route | Metric | Median | Min | Max | Spread | Target | Verdict (median) |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| http://127.0.0.1:5177/ | performance | 91.000 | 91.000 | 91.000 | 0.000 | >= 90 | PASS |
| http://127.0.0.1:5177/ | largest-contentful-paint | 3499.512 | 3499.512 | 3499.512 | 0.000 | <= 2500ms | FAIL |
| http://127.0.0.1:5177/ | total-blocking-time | 68.000 | 68.000 | 68.000 | 0.000 | <= 200ms | PASS |
| http://127.0.0.1:5177/ | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |
| http://127.0.0.1:5177/catalog | performance | 93.000 | 93.000 | 93.000 | 0.000 | >= 90 | PASS |
| http://127.0.0.1:5177/catalog | largest-contentful-paint | 3283.068 | 3283.068 | 3283.068 | 0.000 | <= 2500ms | FAIL |
| http://127.0.0.1:5177/catalog | total-blocking-time | 32.000 | 32.000 | 32.000 | 0.000 | <= 200ms | PASS |
| http://127.0.0.1:5177/catalog | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |

Raw per-run LHR files: `docs/qa/evidence/gate1/lighthouse-median/`.
