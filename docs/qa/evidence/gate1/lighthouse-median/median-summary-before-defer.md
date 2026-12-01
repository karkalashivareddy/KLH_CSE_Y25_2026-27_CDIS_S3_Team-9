# Lighthouse mobile verification — 5 runs per route

Base: `http://127.0.0.1:4320` · preset: Lighthouse mobile: 390x844 @3x, simulate throttling, default mobile network/CPU · generated 2026-11-30T13:33:25.404Z

| Route | Metric | Median | Min | Max | Spread | Target | Verdict (median) |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| http://127.0.0.1:4320/ | performance | 75.000 | 69.000 | 84.000 | 15.000 | >= 90 | FAIL |
| http://127.0.0.1:4320/ | largest-contentful-paint | 3787.528 | 3535.328 | 3955.432 | 420.104 | <= 2500ms | FAIL |
| http://127.0.0.1:4320/ | total-blocking-time | 605.734 | 25.000 | 773.614 | 748.614 | <= 200ms | FAIL |
| http://127.0.0.1:4320/ | cumulative-layout-shift | 0.000 | 0.000 | 0.002 | 0.002 | <= 0.1 | PASS |
| http://127.0.0.1:4320/platform | performance | 90.000 | 75.000 | 94.000 | 19.000 | >= 90 | PASS |
| http://127.0.0.1:4320/platform | largest-contentful-paint | 3456.158 | 3030.271 | 3737.375 | 707.105 | <= 2500ms | FAIL |
| http://127.0.0.1:4320/platform | total-blocking-time | 111.000 | 63.000 | 566.000 | 503.000 | <= 200ms | PASS |
| http://127.0.0.1:4320/platform | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |
| http://127.0.0.1:4320/catalog | performance | 95.000 | 91.000 | 97.000 | 6.000 | >= 90 | PASS |
| http://127.0.0.1:4320/catalog | largest-contentful-paint | 2849.721 | 1002.515 | 2907.221 | 1904.706 | <= 2500ms | FAIL |
| http://127.0.0.1:4320/catalog | total-blocking-time | 34.000 | 11.000 | 389.242 | 378.242 | <= 200ms | PASS |
| http://127.0.0.1:4320/catalog | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |

Raw per-run LHR files: `docs/qa/evidence/gate1/lighthouse-median/`.
