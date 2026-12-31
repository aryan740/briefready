# BriefReady — Final CodeAtScale Hackathon Submission Package

**Team:** ScopeSignal  
**Product:** BriefReady — Evidence-backed project briefs from ambiguous client requests  
**Hackathon:** CodeAtScale Hackathon

## Verified Public Links

- **Public GitHub Repository:** [https://github.com/aryan740/briefready](https://github.com/aryan740/briefready)
- **Live Frontend App (Vercel):** [https://briefready-one-orcin.vercel.app/](https://briefready-one-orcin.vercel.app/)
- **Live Backend API (Render):** [https://briefready-api-piqs.onrender.com](https://briefready-api-piqs.onrender.com)
- **Backend Health Endpoint:** [https://briefready-api-piqs.onrender.com/api/health](https://briefready-api-piqs.onrender.com/api/health)
- **Demo Video / Slides:** *(add submission link here if required)*

> **Cold-start note:** The backend runs on Render's free tier; the first request after idle may take 30–60 seconds to wake up.

## Documentation Included in Repository

- [README.md](../README.md) — product overview, screenshots, setup, tests, privacy warning, limitations & disclosures
- [docs/ARCHITECTURE.md](ARCHITECTURE.md) — architecture diagram, Evidence Gate pipeline, readiness rules & security boundaries
- [docs/SECURITY_AUDIT.md](SECURITY_AUDIT.md) — dependency vulnerability remediation (`zod@4.6.7`, `vitest@5.1.2` → 0 advisories) and production error hardening
- [docs/PHASE_6_AUDIT_REPORT.md](PHASE_6_AUDIT_REPORT.md) — QA audit, 40-case deterministic evaluation & live 6-fixture Gemini snapshot
- Phase notes: [PHASE_1_NOTES.md](PHASE_1_NOTES.md), [PHASE_2_NOTES.md](PHASE_2_NOTES.md), [PHASE_3_NOTES.md](PHASE_3_NOTES.md), [PHASE_4_NOTES.md](PHASE_4_NOTES.md), [PHASE_5_NOTES.md](PHASE_5_NOTES.md)

## Verified Release Summary

- **Security audit**: `npm audit` and `npm audit --omit=dev` both report **0 vulnerabilities** (`zod@4.6.7`, `vitest@5.1.2`); `GEMINI_API_KEY` absent from Git history, tracked files, and frontend bundles.
- **Static checks**: `eslint .` (0 errors, 0 warnings), `tsc` client & server (0 errors).
- **Vitest (`npm test`, `vitest@5.1.2`)**: **75 / 75 passed** across 6 test files (40 synthetic deterministic fixtures + Evidence Gate + `"Make it modern"` recovery, downgrade & dedupe + missing-domain question generation + readiness + brief/export + 8 **mock-model** API tests).
- **Playwright E2E (`e2e/briefready.spec.ts`)**: **4 / 4 passed** across desktop (`1440×900`) and mobile (`390×844`) using deterministic API fixtures.
- **Live Gemini 6-fixture snapshot (`gemini-3.5-flash-lite`)**: 6 / 6 `200 OK`, 49 accepted findings, 26 / 26 non-missing quote coverage (100%), 0 offset errors, 0 missing items with fabricated quotes, 0 false-positive conflicts, 2 / 2 expected conflicts.
- **Live repeatability (`Harbor Roasters` × 3 runs)**: identical counts across all 3 runs (`accepted=10`, `confirmed=4`, `unclear=5`, `missing=1`, `downgraded=1`, `conflicts=2`).

## Privacy Warning & Known Limitations

- **Do not paste confidential or sensitive client information:** Client text is sent through the backend to Google's Gemini API for extraction; BriefReady does not store or log requests, but third-party processing applies.
- **Render free-tier cold starts:** First API request after idle may take 30–60s.
- **Quote matching ≠ semantic accuracy:** Offset verification proves verbatim grounding, not semantic perfection.
- **English heuristics:** Conflict, negation, vague-phrase coverage, and ambiguity checks cover common English phrasing.
- **Ephemeral session state:** No database or browser storage; export Markdown, Plain Text, or PDF before closing.

## Contribution & AI-Assistance Disclosure

- **Team ScopeSignal:** Product direction, Round 1 architecture, Evidence Gate rules, phased reviews, credential configuration, GitHub publishing, Render/Vercel deployments, and public testing.
- **AI Coding Assistance:** Code scaffolding, verification modules, React UI, test suites, synthetic fixtures, deployment configs, and documentation were developed with **Google Antigravity** acting as an AI pair programmer under Team ScopeSignal's review. Runtime extraction uses Google's **Gemini API (`gemini-3.5-flash-lite`)**.
