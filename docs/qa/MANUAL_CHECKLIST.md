# Manual Attack Checklist

Status key: `NOT RUN` until evidence is saved under `docs/qa/evidence/manual/`. Do not convert a blocked or unexecuted check into a pass.

## Functional

- [ ] `NOT RUN` Every button, link, form and menu clicked at least once.
- [ ] `NOT RUN` Back/forward and refresh verified on every route.
- [ ] `NOT RUN` Deep links open the correct view.
- [ ] `NOT RUN` Query-string state restores catalog filters.
- [ ] `NOT RUN` Forms reject bad input and accept good input.
- [ ] `NOT RUN` Double submits are blocked.
- [ ] `NOT RUN` Logout clears state and protected routes never flash protected content.

## Visual

- [ ] `NOT RUN` Compare against `SPEC.md`; alignment, spacing, truncation and long/short content.
- [ ] `NOT RUN` 1-item and 100-item lists.
- [ ] `NOT RUN` Image aspect ratios, dark/light themes, forced-colors mode and print preview.

## Responsive

- [ ] `NOT RUN` 320, 390, 768, 1024, 1280, 1536, 1920 and 2560 px; rotate device emulation.
- [ ] `NOT RUN` Keyboard does not hide focused field.
- [ ] `NOT RUN` Sticky headers do not cover anchored content (`scroll-padding-top`).

## Motion

- [ ] `NOT RUN` Scroll fast/slow; resize mid-animation; switch routes mid-animation; switch tabs and return.
- [ ] `NOT RUN` 4× CPU throttle long-task review.
- [ ] `NOT RUN` 20 route changes: `ScrollTrigger.getAll().length` and `document.getAnimations().length` return to baseline.
- [ ] `NOT RUN` StrictMode double mount leaves no duplicate animations or listeners.

## Accessibility

- [ ] `NOT RUN` Keyboard-only run of every flow.
- [ ] `NOT RUN` Screen-reader semantics: names, roles, states, live regions, headings and landmarks.
- [ ] `NOT RUN` 200% zoom and 400% reflow at 1280 px.
- [ ] `NOT RUN` Text-spacing override causes no clipping.
- [ ] `NOT RUN` Touch targets ≥ 44 px; no colour-only information; errors announced.

## Security

- [ ] `NOT RUN` Storage and cookies inspected.
- [ ] `NOT RUN` Bundle searched for secrets/API keys.
- [ ] `NOT RUN` CSP header verified and zero console violations in the Nginx-served production build.
- [ ] `NOT RUN` Redirects accept only same-origin relative paths; no unsanitized `dangerouslySetInnerHTML`.
- [ ] `NOT RUN` Third-party host count is zero.

## Cross-browser

- [ ] `NOT RUN` Chromium, Firefox and WebKit suites.
- [ ] `NOT RUN` `color-mix`, `backdrop-filter`, `animation-timeline`, `:has`, View Transitions and `text-wrap` degrade cleanly.

## Environment blockers

Docker daemon is unavailable locally, so Nginx CSP, ZAP and full-stack E2E checks remain `BLOCKED locally / CI required`. Exact owner command:

```powershell
cd apps/web
docker compose up -d --build --wait --wait-timeout 180 api
$env:E2E_CHECKOUT = '1'
npm run test:e2e
```
