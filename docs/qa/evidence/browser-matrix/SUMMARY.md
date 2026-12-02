# Browser matrix verification

Executed on `feat/mongodb-premium-redesign` against the isolated baseline API
`cr-e2e-baseline` at `http://127.0.0.1:18090`. Browser binaries were installed
locally with `npx playwright install chromium firefox webkit`; no repository
dependency was added.

## Commands and results

| Suite | Command | Result |
| --- | --- | --- |
| Guards (all engines) | `E2E_BROWSERS=chromium,firefox,webkit E2E_API_TARGET=http://127.0.0.1:18090 npm run test:e2e:guards -- --reporter=list,json --workers=3` | `55 passed, 0 failed` (`guards.txt`, `guards.json`) |
| Sweeps, Chromium | `E2E_BROWSERS=chromium E2E_API_TARGET=http://127.0.0.1:18090 npm run test:e2e:sweeps -- --reporter=list,json --workers=2` | `20 passed, 0 failed` (`sweeps-chromium.txt`, `sweeps-chromium.json`) |
| Sweeps, Firefox | `E2E_BROWSERS=firefox E2E_API_TARGET=http://127.0.0.1:18090 npm run test:e2e:sweeps -- --reporter=list,json --workers=2` | `10 passed, 0 failed` (`sweeps-firefox.txt`, `sweeps-firefox.json`) |
| Sweeps, WebKit | `E2E_BROWSERS=webkit E2E_API_TARGET=http://127.0.0.1:18090 npm run test:e2e:sweeps -- --reporter=list,json --workers=2` | `20 passed, 0 failed` (`sweeps-webkit.txt`, `sweeps-webkit.json`) |

Raw per-sweep screenshots live in `sweep-artifacts/`. Tracked
`docs/qa/evidence/phase-d/` snapshots were restored from `HEAD` after every
sweep so the base design evidence is unchanged.

## Engine-specific handling

- WebKit’s default Tab setting omits anchors from the native Tab cycle. The skip
  link is first in the DOM and is still keyboard-activatable via explicit
  focus + Enter. The guard asserts tabs-only ordering for WebKit and strict
  skip-link-first ordering for Chromium/Firefox.
- WebKit Vite dev-server font preload warnings are filtered narrowly in
  `apps/web/e2e/fixtures/evidence.ts`; `document.fonts.check()` independently
  confirms that all three self-hosted fonts load.
- The skip link uses a clip-based hide/reveal pattern so it is not exposed as a
  focusable off-screen element in WebKit.

No PASS is claimed for any check that was not executed; all four commands above
were executed locally with the results shown.
