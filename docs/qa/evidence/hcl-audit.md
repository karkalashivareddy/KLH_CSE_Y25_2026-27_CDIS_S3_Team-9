# Whole-repository Terraform wording audit

Date: 2026-12-01. Branch: `feat/mongodb-premium-redesign`.

## Method

Executed from the repository root:

- `git grep -in -I -w -E "hcl|HashiCorp Configuration Language" -- .` - semantic whole-word hits.
- `git grep -in -I "hcl" -- .` - raw case-insensitive substring hits, including accidental base64 fragments in Lighthouse JSON evidence.
- `git grep -in -I "HashiCorp Configuration Language" -- .` - exact phrase hits.
- `git grep -in -I -E "hcl|hashicorp configuration language" -- apps/web README.md PROJECT_COMPLETION_REPORT.md CODE_OF_CONDUCT.md CONTRIBUTING.md SECURITY.md` - public-facing text check.
- PDF files were byte-searched as ISO-8859-1 text for the same patterns; both returned 0 clear-text hits.

Semantic whole-word hits: 13. Exact phrase hits: 0. Raw substring hits: 458. Public-facing text hits: 0.

Classification:

- **(a) public-facing wording that presents the acronym as an application technology or capability:** none found; therefore no public copy was reworded.
- **(b) legitimate developer/infrastructure documentation or evidence:** all semantic hits below; raw hits in evidence JSON are accidental base64 fragments and are retained unchanged.

No `.tf` file was edited, deleted or renamed. No `apps/web` source or public-facing copy contained the search term.

## Semantic hits (file:line)

| File:line | Class | Reason / action |
| --- | --- | --- |
| `docs/04-architecture-decisions/ADR-004-terraform.md:9` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/10-deployment/TERRAFORM_MODULES.md:9` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/10-deployment/TERRAFORM_MODULES.md:12` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/10-deployment/TERRAFORM_MODULES.md:13` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/10-deployment/TOOLCHAIN_VERSIONS.md:21` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/migration/00-baseline-audit.md:122` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/migration/00-baseline-audit.md:123` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/DEFECTS.md:74` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/gate1/FINAL_GATE_STATUS.md:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/ROOT_CAUSE.md:77` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/reports/PHASE_8_IMPLEMENTATION_REPORT.md:15` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/security/S1_WAF_RATE_LIMITS.md:44` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/ui-redesign/PREMIUM_BASELINE.md:66` | (b) | Developer/infrastructure doc or evidence; retained. |

## Raw substring hits (file:line)

Includes the semantic developer-doc lines above plus accidental base64 fragments in developer evidence JSON. Class (b), retained unchanged.

| File:line | Class | Reason / action |
| --- | --- | --- |
| `docs/04-architecture-decisions/ADR-004-terraform.md:9` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/10-deployment/TERRAFORM_MODULES.md:9` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/10-deployment/TERRAFORM_MODULES.md:12` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/10-deployment/TERRAFORM_MODULES.md:13` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/10-deployment/TOOLCHAIN_VERSIONS.md:21` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/migration/00-baseline-audit.md:122` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/migration/00-baseline-audit.md:123` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/DEFECTS.md:74` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/gate1/FINAL_GATE_STATUS.md:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/cart-desktop.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/cart-desktop.json:5506` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/cart-mobile.json:105` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/checkout-desktop.json:5477` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-desktop.json:105` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-desktop.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-desktop.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-desktop.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-desktop.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-desktop.json:6256` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-mobile.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-mobile.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-mobile.json:120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-mobile.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-mobile.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-mobile.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-mobile.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-mobile.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/home-mobile.json:6205` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-desktop.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-desktop.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-desktop.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-desktop.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-desktop.json:5895` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-mobile.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-mobile.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-mobile.json:120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-mobile.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-mobile.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-mobile.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-mobile.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-mobile.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-before/platform-mobile.json:5909` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/catalog-desktop.json:5582` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/catalog-mobile.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/catalog-mobile.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/catalog-mobile.json:5668` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/home-desktop.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/home-desktop.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/home-desktop.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/home-desktop.json:6317` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/home-mobile.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/home-mobile.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/home-mobile.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/home-mobile.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/home-mobile.json:5980` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/platform-desktop.json:5943` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/platform-mobile.json:120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/platform-mobile.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/platform-mobile.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/platform-mobile.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/platform-mobile.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/platform-mobile.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final1/platform-mobile.json:6092` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/cart-desktop.json:5494` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/cart-mobile.json:5562` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/catalog-desktop.json:105` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/catalog-mobile.json:5596` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/checkout-desktop.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/checkout-desktop.json:120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/checkout-desktop.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/checkout-desktop.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/checkout-desktop.json:5484` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/checkout-mobile.json:5552` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-desktop.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-desktop.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-desktop.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-desktop.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-desktop.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-desktop.json:6404` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-mobile.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-mobile.json:120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-mobile.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-mobile.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-mobile.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-mobile.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-mobile.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/home-mobile.json:5966` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/platform-desktop.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/platform-desktop.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/platform-desktop.json:5944` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/platform-mobile.json:120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/platform-mobile.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/platform-mobile.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/platform-mobile.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/platform-mobile.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/platform-mobile.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-final2/platform-mobile.json:5979` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/ROOT_CAUSE.md:77` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run1.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run2.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run2.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run2.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run2.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run2.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run2.json:3700` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run3.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run3.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run3.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run4.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run4.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run4.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/catalog-run4.json:3645` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run1.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run1.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run1.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run1.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run1.json:3471` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run2.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run2.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run2.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run2.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run2.json:3410` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run3.json:73` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run3.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run3.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run3.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run3.json:3430` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run4.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run4.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run4.json:3530` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run5.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run5.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run5.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run5.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run5.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/home-run5.json:3488` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run1.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run1.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run1.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run1.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run1.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run1.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run1.json:3120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run2.json:73` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run2.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run2.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run2.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run2.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run2.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run2.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run2.json:3129` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run3.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run3.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run3.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run3.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run3.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run3.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run3.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run3.json:3162` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run4.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run4.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run4.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run4.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run4.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run4.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run4.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run4.json:3167` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run5.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run5.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run5.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run5.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run5.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run5.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run5.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-font-optional/platform-run5.json:3209` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run1.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run2.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run2.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run2.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run2.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run2.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run2.json:3700` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run3.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run3.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run3.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run4.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run4.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run4.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/catalog-run4.json:3645` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run1.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run1.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run1.json:3494` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run2.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run2.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run2.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run2.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run2.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run2.json:3437` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run3.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run3.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run3.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run3.json:3551` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run4.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run4.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run4.json:3530` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run5.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run5.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run5.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run5.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run5.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/home-run5.json:3488` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run1.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run1.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run1.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run1.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run1.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run1.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run1.json:3120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run2.json:73` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run2.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run2.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run2.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run2.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run2.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run2.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run2.json:3129` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run3.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run3.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run3.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run3.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run3.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run3.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run3.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run3.json:3162` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run4.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run4.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run4.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run4.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run4.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run4.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run4.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run4.json:3167` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run5.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run5.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run5.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run5.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run5.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run5.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run5.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-gzip/platform-run5.json:3209` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/catalog-run2.json:2759` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/catalog-run3.json:2833` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/catalog-run4.json:73` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/catalog-run4.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/catalog-run4.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/catalog-run5.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run1.json:73` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run1.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run1.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run1.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run1.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run1.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run1.json:4491` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run2.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run2.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run2.json:4725` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run3.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run3.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run3.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run3.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run3.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run3.json:4952` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run4.json:73` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run4.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run4.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run4.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run4.json:4790` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run5.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run5.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run5.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run5.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/home-run5.json:4888` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run1.json:73` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run1.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run1.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run1.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run1.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run1.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run1.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run1.json:3155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run2.json:73` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run2.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run2.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run2.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run2.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run2.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run2.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run2.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run2.json:3155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run3.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run3.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run3.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run3.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run3.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run3.json:3020` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run4.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run4.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run4.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run4.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run4.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run4.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run4.json:2948` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run5.json:73` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run5.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run5.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run5.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run5.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run5.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run5.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run5.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run5.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/archive-idle-defer/platform-run5.json:3006` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run1.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run1.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run1.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run1.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run1.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run2.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run2.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run2.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run2.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run2.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run3.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run3.json:3720` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run4.json:3648` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run5.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run5.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run5.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run5.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run5.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/catalog-run5.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run1.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run1.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run1.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run1.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run1.json:3373` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run2.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run2.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run2.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run2.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run2.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run3.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run3.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run3.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run3.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run3.json:3503` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run4.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run4.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run4.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run4.json:3579` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run5.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run5.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run5.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/home-run5.json:3687` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run1.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run1.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run1.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run1.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run1.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run1.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run1.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run1.json:3159` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run2.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run2.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run2.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run2.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run2.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run2.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run2.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run2.json:3149` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run3.json:83` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run3.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run3.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run3.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run3.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run3.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run3.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run3.json:3202` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run4.json:78` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run4.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run4.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run4.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run4.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run4.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run4.json:3166` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run5.json:88` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run5.json:93` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run5.json:98` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run5.json:103` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run5.json:108` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run5.json:123` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/gate1/lighthouse-median/platform-run5.json:3160` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-a/lighthouse-home-before.json:6736` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-desktop.html:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-desktop.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-desktop.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-desktop.json:120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-desktop.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-desktop.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-desktop.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-desktop.json:5641` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-mobile.html:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-mobile.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-mobile.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-mobile.json:120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-mobile.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-mobile.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/cart-mobile.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/catalog-desktop.html:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/phase-d/lighthouse/catalog-desktop.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/catalog-mobile.html:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/phase-d/lighthouse/catalog-mobile.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/catalog-mobile.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/checkout-desktop.html:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/phase-d/lighthouse/checkout-desktop.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/checkout-desktop.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/checkout-desktop.json:5617` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/checkout-mobile.html:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/phase-d/lighthouse/checkout-mobile.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-desktop.html:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-desktop.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-desktop.json:120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-desktop.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-desktop.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-desktop.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-desktop.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-desktop.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-desktop.json:6370` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-mobile.html:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-mobile.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-mobile.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-mobile.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/home-mobile.json:6179` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-desktop.html:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-desktop.json:110` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-desktop.json:6031` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-mobile.html:20` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-mobile.json:115` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-mobile.json:120` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-mobile.json:125` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-mobile.json:130` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-mobile.json:135` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-mobile.json:140` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-mobile.json:155` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/qa/evidence/phase-d/lighthouse/platform-mobile.json:6070` | (b) | Accidental base64 substring in Lighthouse evidence JSON; retained. |
| `docs/reports/PHASE_8_IMPLEMENTATION_REPORT.md:15` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/security/S1_WAF_RATE_LIMITS.md:44` | (b) | Developer/infrastructure doc or evidence; retained. |
| `docs/ui-redesign/PREMIUM_BASELINE.md:66` | (b) | Developer/infrastructure doc or evidence; retained. |

## Self-referential note

This audit document necessarily repeats the search term and the `.hcl` filenames listed above. Those self-hits are class (b) evidence created after the audit and are not part of the pre-existing hit list.

## Gate

HCL wording audit: **PASS - no public-facing reword required**.
