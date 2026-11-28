# Backend Issues — Frontend Redesign

Canonical register: `docs/qa/BACKEND_ISSUES.md`. No backend code or API contract was changed.

The highest-impact items for UI implementation are:

- **BQ-01** API unavailable locally (Docker daemon down): full-stack E2E, Nginx header and ZAP checks are `BLOCKED locally / CI required`.
- **BQ-06** Payment is a deterministic simulator: every checkout view must say “Simulated payment — no real charge”.
- **BQ-07** A `(customer, idempotency key)` pair is unique: generate one key per attempt and rotate it for a corrected retry.
- **BQ-08** Cart adds do not reserve stock: checkout revalidates and insufficient stock returns 409.
- **BQ-09** Frontend role checks are UX only: the backend remains authoritative.
- **BQ-10** Non-JSON errors currently surface as `Request failed (status)`: map known statuses to actionable copy.

All documentation inconsistencies (BQ-02 to BQ-05) are recorded in the canonical file with owner decisions where needed.
