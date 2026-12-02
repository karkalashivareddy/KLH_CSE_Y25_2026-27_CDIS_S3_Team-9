# Lighthouse mobile verification — 5 runs per route

Base: `http://127.0.0.1:4320` · preset: Lighthouse mobile: 390x844 @3x, simulate throttling, default mobile network/CPU · generated 2026-11-30T16:42:39.719Z

| Route | Metric | Median | Min | Max | Spread | Target | Verdict (median) |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| http://127.0.0.1:4320/ | performance | 62.000 | 60.000 | 86.000 | 26.000 | >= 90 | FAIL |
| http://127.0.0.1:4320/ | largest-contentful-paint | 3876.098 | 3594.417 | 4110.347 | 515.930 | <= 2500ms | FAIL |
| http://127.0.0.1:4320/ | total-blocking-time | 1339.444 | 213.000 | 1591.000 | 1378.000 | <= 200ms | FAIL |
| http://127.0.0.1:4320/ | cumulative-layout-shift | 0.013 | 0.000 | 0.013 | 0.013 | <= 0.1 | PASS |
| http://127.0.0.1:4320/platform | performance | 71.000 | 68.000 | 91.000 | 23.000 | >= 90 | FAIL |
| http://127.0.0.1:4320/platform | largest-contentful-paint | 3441.965 | 3225.977 | 3721.714 | 495.738 | <= 2500ms | FAIL |
| http://127.0.0.1:4320/platform | total-blocking-time | 848.000 | 107.000 | 1070.907 | 963.907 | <= 200ms | FAIL |
| http://127.0.0.1:4320/platform | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |
| http://127.0.0.1:4320/catalog | performance | 81.000 | 73.000 | 88.000 | 15.000 | >= 90 | FAIL |
| http://127.0.0.1:4320/catalog | largest-contentful-paint | 3034.382 | 1018.534 | 3339.856 | 2321.323 | <= 2500ms | FAIL |
| http://127.0.0.1:4320/catalog | total-blocking-time | 603.139 | 476.733 | 826.500 | 349.767 | <= 200ms | FAIL |
| http://127.0.0.1:4320/catalog | cumulative-layout-shift | 0.000 | 0.000 | 0.000 | 0.000 | <= 0.1 | PASS |

Raw per-run LHR files: `docs/qa/evidence/gate1/lighthouse-median/`.
