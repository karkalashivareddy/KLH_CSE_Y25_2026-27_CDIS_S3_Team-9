# Dependency Record — Frontend Redesign

Verified: 2026-11-28. All packages below are pinned to **exact** versions in `apps/web/package.json` and `package-lock.json`. Release dates were read from the npm registry with `npm view <pkg>@<version> time --json`; every selected version is at least 14 days old. `npm audit --omit=dev` and the full `npm audit` both report `found 0 vulnerabilities`.

| Package | Version | Published | Scope | Licence | Purpose |
|---|---|---|---|---|---|
| `motion` | 14.14.0 | 2026-11-13 | dependency | MIT | Route/component/state animation, `MotionConfig`, shared layout primitives |
| `gsap` | 3.15.1 | 2026-11-04 | dependency | GSAP Standard “no charge” licence | ScrollTrigger only for the desktop pinned “Life of an order” story |
| `@gsap/react` | 2.1.2 | 2025-01-15 | dependency | GSAP Standard licence | `useGSAP` scoped cleanup for the pinned story |
| `lenis` | 1.3.27 | 2026-10-15 | dependency | MIT | Smooth scrolling on `/` and `/platform` only; no touch sync |
| `lucide-react` | 1.72.0 | 2026-11-11 | dependency | ISC | Tree-shaken named icons, 1.5 px stroke, decorative `aria-hidden` |
| `clsx` | 2.1.1 | 2024-04-23 | dependency | MIT | Conditional class composition |
| `class-variance-authority` | 0.7.1 | 2024-11-26 | dependency | Apache-2.0 | Typed primitive variants (button/badge/card) |
| `@fontsource-variable/inter` | 5.3.0 | 2026-07-19 | dependency | OFL-1.1 | Self-hosted UI/body font |
| `@fontsource-variable/space-grotesk` | 5.3.0 | 2026-07-19 | dependency | OFL-1.1 | Self-hosted display font |
| `@fontsource-variable/jetbrains-mono` | 5.3.0 | 2026-07-19 | dependency | OFL-1.1 | Self-hosted numeric/code font with tabular numerals |
| `@axe-core/playwright` | 4.14.0 | 2026-10-15 | devDependency | MPL-2.0 | Automated WCAG 2.2 A/AA sweeps in Playwright |

## Deliberate omissions

- `tailwind-merge` is **not** installed. The audit found a plain-CSS system and the decision was to extend it with custom properties rather than adopt Tailwind.
- `sharp` is **not** installed. No raster assets were supplied; all new visuals are in-repo SVG/CSS. If raw images are later supplied, add `sharp` as an exact pinned dev dependency and regenerate the optimisation script.
- No analytics, cookie consent, CDN, external font or third-party script package is added; these conflict with the strict CSP and the honesty constraints.

## Licence handling

Fontsource packages ship the OFL licence with the font files; the icon set is ISC; Motion/Lenis/clsx are MIT; CVA is Apache-2.0; axe-core Playwright is MPL-2.0. GSAP’s no-charge standard licence permits this use; no premium/club plugin is used. The licence files remain in `node_modules` and are not copied into the production bundle.
