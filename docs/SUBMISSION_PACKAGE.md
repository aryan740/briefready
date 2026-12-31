# BriefReady — Final CodeAtScale Hackathon Submission Package

**Team:** ScopeSignal  
**Product:** BriefReady — Evidence-backed project briefs from ambiguous client requests  
**Hackathon:** CodeAtScale Hackathon

> Items marked `[PENDING]` require account sign-in/approval from Team ScopeSignal and have **not** been fabricated.

## Links

- **Public GitHub Repository:** `[PENDING — publish to https://github.com/<your-username>/briefready]`
- **Live Frontend URL (Vercel):** `[PENDING — deploy frontend after pushing repository]`
- **Live Backend API URL (Render):** `[PENDING — deploy Express API via render.yaml]`
- **Backend Health Endpoint:** `[PENDING — <render-url>/api/health]`
- **Demo Video / Slides:** `[PENDING — add if required by submission form]`

## Documentation Included in Repository

- [README.md](../README.md) — product overview, screenshots, setup, tests, security, limitations & disclosures
- [docs/ARCHITECTURE.md](ARCHITECTURE.md) — architecture diagram, Evidence Gate pipeline, readiness rules & security boundaries
- [docs/PHASE_6_AUDIT_REPORT.md](PHASE_6_AUDIT_REPORT.md) — full QA audit, 40-case deterministic evaluation, live 6-fixture Gemini evaluation & security audit
- Phase notes: [PHASE_1_NOTES.md](PHASE_1_NOTES.md), [PHASE_2_NOTES.md](PHASE_2_NOTES.md), [PHASE_3_NOTES.md](PHASE_3_NOTES.md), [PHASE_4_NOTES.md](PHASE_4_NOTES.md), [PHASE_5_NOTES.md](PHASE_5_NOTES.md)

## Verified Metrics Snapshot (Pre-Release)

- **Git history**: 20 verified incremental commits on `main` (pre-release commit adds docs/screenshots).
- **Secret scan**: `GEMINI_API_KEY` absent from full Git history, all tracked files, and built frontend bundles.
- **Static checks**: `eslint .` (0 errors, 0 warnings), `tsc` client & server (0 errors).
- **Vitest (`npm test`)**: 70 / 70 passed across 6 test files (includes 40 synthetic deterministic fixtures + 8 mock-model API integration tests).
- **Playwright E2E (`e2e/briefready.spec.ts`)**: 4 / 4 passed across desktop (`1440×900`) and mobile (`390×844`) using deterministic API fixtures.
- **Live Gemini 6-fixture evaluation (`gemini-3.5-flash-lite`)**: 6 / 6 `200 OK`, 49 accepted findings, 26 / 26 non-missing quote coverage (100%), 0 offset errors, 0 missing items with fabricated quotes, 0 false-positive conflicts, 0 missed conflicts.
- **Live repeatability (`Harbor Roasters` × 3 runs)**: identical counts across all 3 runs (`accepted=10`, `confirmed=4`, `unclear=5`, `missing=1`, `downgraded=1`, `conflicts=2`).

## Known Limitations

- Exact quote matching verifies verbatim textual grounding and character offsets — **not** semantic accuracy.
- Live Gemini evaluation covered a 6-fixture representative subset (not all 40 cases) to respect API quota.
- Conflict, negation, and ambiguity checks are finite English heuristics.
- Session state is intentionally ephemeral in memory (no database or browser storage). Export Markdown, Plain Text, or PDF before refreshing/closing.
- Live Gemini API may occasionally return transient `503` responses (mitigated with 1 bounded retry + manual **Retry analysis** button).

## Contribution & AI-Assistance Disclosure

- **Team ScopeSignal Contribution:** Defined the problem, product workflow, brand palette/direction, Evidence Gate rules, Round 1 plan, phased approval reviews, local Gemini API key configuration, live verification approvals, and repository/deployment decisions.
- **AI Coding Assistance:** Code scaffolding, shared verification modules, React UI components, test suites, synthetic evaluation fixtures, deployment configs, and documentation were developed with **Google Antigravity** acting as an AI coding pair programmer under Team ScopeSignal's direction and review. Runtime extraction uses Google's **Gemini API (`gemini-3.5-flash-lite`)** when configured.
