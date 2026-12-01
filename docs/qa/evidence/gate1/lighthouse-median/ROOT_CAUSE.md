# Lighthouse root-cause analysis (Step 5)

Final executed command:

```bash
cd apps/web
node scripts/run-lighthouse-median.mjs http://127.0.0.1:5174 --routes=/,/platform,/catalog --runs=5
```

Preset: `Lighthouse mobile: 390x844 @3x, simulate throttling, default mobile network/CPU`. Target: production Nginx container `cloudresilience-web:flowshots` on the isolated `cr-e2e-baseline_application` network. Raw output: `lh-final-median.txt`, `median-summary.md`, `median-summary.json` and `home-run*.json` / `platform-run*.json` / `catalog-run*.json`. Diagnostic extraction: `node scripts/analyze-lighthouse-median.mjs` → `lh-root-cause-analysis.txt`.

## Final median verdict

| Route | Performance | LCP | TBT | CLS | Verdict |
| --- | ---: | ---: | ---: | ---: | --- |
| `/` | 62 | 3889.814 ms | 1460.373 ms | 0.013 | **FAIL** (performance, LCP, TBT) |
| `/platform` | 69 | 3430.080 ms | 819.375 ms | 0.000 | **FAIL** (performance, LCP, TBT) |
| `/catalog` | 81 | 1049.353 ms | 809.488 ms | 0.000 | **FAIL** (performance, TBT) |

Targets: performance `>= 90`, LCP `<= 2500 ms`, TBT `<= 200 ms`, CLS `<= 0.1`. CLS passes on every route. The performance/LCP/TBT targets do **not** pass. No threshold or Lighthouse throttling setting was changed.

## What was actually fixed

1. Nginx `gzip on` with `gzip_vary on`, `gzip_proxied any` and `gzip_types` covering the app's CSS/JS/JSON/SVG responses (`apps/web/nginx-unprivileged.conf`). Verified with `curl.exe -sSI -H "Accept-Encoding: gzip"` against CSS and JS assets: both returned `Vary: Accept-Encoding` and `Content-Encoding: gzip`.
2. Font preloads reduced to the Inter face actually used above the fold (`apps/web/index.html`), instead of preloading Inter, JetBrains Mono and Space Grotesk.

Raw transferred bytes for the index JS/CSS dropped from 689 KiB to 294 KiB total, but byte weight was not the dominant remaining cost.

## Root cause from the executed LHRs

### Home (`/`)

- LCP element: `div.cr-visual-landing > section.cr-visual-hero > div.cr-visual-hero-copy > p.cr-visual-hero-lead`.
- LCP phases in the median-representative run: TTFB **26.2 ms**, element render delay **1788.76 ms**. Network/TTFB is not the problem; the hero text cannot paint until the React tree and its styles have been evaluated and laid out.
- Median main-thread work: `other` 2408.7 ms, `scriptEvaluation` 1765.43 ms, `styleLayout` 1651.64 ms, `paintCompositeRender` 720.61 ms.
- Bootup median: document 2163.19 ms, `index-*.js` 1495.42 ms, `Overview-*.js` 936.42 ms, `gsap-*.js` 667.8 ms, unattributable 1101.75 ms.
- Representative run had 15 long tasks totalling 4872 ms, including a single 2989 ms unattributable task. That is the direct cause of TBT 1460 ms.

### Platform (`/platform`)

- LCP element: the `h1` in `div.route-enter > div.platform-page > div.page-content`.
- LCP phases: TTFB **9.99 ms**, element render delay **931.65 ms**.
- Median main-thread work: `other` 1614.03 ms, `styleLayout` 1348.36 ms, `scriptEvaluation` 1063.28 ms.
- Bootup median: document 1592.9 ms, `index-*.js` 926.24 ms, `gsap-*.js` 756.58 ms. Representative run: 12 long tasks totalling 2092 ms.

### Catalog (`/catalog`)

- LCP is already good (1049.353 ms median; render delay 567.29 ms), showing server response and static markup are fine.
- TBT still fails because `index-*.js` bootup median is 1217.7 ms and the representative run has 12 long tasks totalling 1718 ms; the largest single task is 450 ms in `index-*.js`.

### Network weights in the representative home run

| Asset | Transfer | Resource |
| --- | ---: | ---: |
| `index-*.js` | 97,380 B | 315,182 B |
| `inter-latin-wght-normal.woff2` | 48,900 B | 48,256 B |
| `gsap-*.js` | 44,971 B | 113,939 B |
| `jetbrains-mono-latin-wght-normal.woff2` | 41,048 B | 40,404 B |
| `space-grotesk-latin-wght-normal.woff2` | 22,932 B | 22,288 B |
| `index-*.css` | 17,864 B | 93,368 B |
| `lenis-*.js` | 6,107 B | 18,704 B |
| `Overview-*.js` | 5,697 B | 13,959 B |

The dominant cost is main-thread script evaluation plus style/layout from the animated React tree, not response size. The three font files are still loaded by CSS even though only Inter is preloaded; removing all font preloads did not help.

## Rejected experiments (raw evidence retained)

- **Idle-deferring Lenis/GSAP with `requestIdleCallback`** (`archive-idle-defer/`, `lh-after-defer.txt`): regressed home LCP to 5348–5883 ms and added CLS 0.039; reverted.
- **Inter-only preload + gzip** (`archive-gzip/`, `lh-after-gzip.txt`): accepted partial improvement; raw bytes dropped 689 KiB → 294 KiB, but targets still failed.
- **`font-display: optional`, no font preload, and coarse-pointer Lenis skip combined** (`archive-font-optional/`): home medians 59 / 4082 ms / 1748 ms, worse than the gzip baseline; all three changes were reverted. The final image was rebuilt from the reverted source.
- Changing Lighthouse throttling, lowering thresholds, or mocking faster paint was not done because that would not be honest verification.

## Why the gate is not PASS

A PASS would require roughly a 4–7× reduction in main-thread blocking work and a 1.6× reduction in home LCP render delay while keeping the current animated design. That needs a structural change (for example, a server-rendered/static hero with the rest of the showcase deferred, and substantially smaller initial JavaScript), not another header or font tweak. Such a redesign was not made because the user explicitly required the existing page designs and animation to remain, and because scope decisions need explicit approval.

Gate status: **NOT PASSED**. Push/CI verification remains blocked by this gate and by the pending explicit M2/HCL scope decision.
