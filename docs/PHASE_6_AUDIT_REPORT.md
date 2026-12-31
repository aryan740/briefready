# BriefReady — Phase 6 Quality, Security & Evaluation Audit Report

**Team ScopeSignal · CodeAtScale Hackathon**

## 1. Issues Discovered & Fixed in Phase 6

1. **Conflict detector gap (`conflict-04`)** — The 40-case synthetic suite caught that `"customers must be able to pay invoices via Stripe checkout"` did not match `inclusionRe`. Added `must\s+be\s+able\s+to` to `shared/evidenceGate.ts` (40/40 deterministic fixtures now pass).
2. **Critical readiness sections could be hidden as `N/A`** — Restricted `Mark N/A` strictly to non-critical sections (`exclusions`, `client_responsibilities`, `developer_responsibilities`, `acceptance_criteria`) in both `shared/briefBuilder.ts` and `src/components/BriefTab.tsx`. Critical sections (`objective`, `deliverables_features`, `budget`, `timeline`) can no longer be hidden to inflate readiness.
3. **Total vs. unresolved conflicts ambiguity** — Updated `AnalysisWorkbench.tsx` header copy to display `<detected> detected · <unresolved> unresolved` alongside the live `ReadinessStrip`.
4. **Scope conflict target section mapping** — Updated `buildConflictQuestion` so `scope` conflicts apply approved clarifications to `deliverables_features` (instead of `exclusions`).
5. **Development-phase labels removed from public UI** — Cleaned `src/App.tsx`, `src/components/RequestComposer.tsx`, and `src/components/Footer.tsx` to read as a cohesive product with zero `"Phase X"` wording.
6. **Bundle chunking** — Added `manualChunks` (`vendor-react`, `vendor-zod`) alongside existing `React.lazy` for `AnalysisWorkbench`, eliminating Vite's `> 500 kB` chunk warning.
7. **Standalone production static serving (`SERVE_STATIC=true`)** — Added `/api`-first routing order and same-origin CORS guard in `server/app.ts` so standalone Node production builds serve static assets, direct SPA routes, and JSON `404`/`400` API errors cleanly.
8. **Inline submitting indicator** — Added a calm `role="status"` progress banner inside `RequestComposer.tsx` during live Gemini extraction.
9. **Playwright E2E selector & strict-mode fixes** — Fixed disabled-textarea selection inside the clarification loop and scoped disclaimer locators to visible regions (avoiding the hidden print-only `PrintBrief` copy).

---

## 2. Test & Build Results (Clearly Distinguished by Mode)

### Static & Build Checks
- `npm run lint` (`eslint .` covering `src/`, `server/`, `shared/`, `tests/`, `e2e/`): **0 errors, 0 warnings**
- `npm run typecheck`: **0 errors** (client + server)
- `npm run build`: **Passed** (`dist/index.html` 1.33 kB, `vendor-react` 31.23 kB / 9.90 kB gzip, `vendor-zod` 53.43 kB / 12.21 kB gzip, `AnalysisWorkbench` 143.39 kB / 24.21 kB gzip, `index` 441.73 kB / 131.50 kB gzip; server compiled cleanly to `dist-server/`).

### Automated Deterministic & Mock Tests (`npm test` — Vitest)
- **70 / 70 passed** (6 test files, 2.85s):
  - `tests/evaluation.test.ts` — **41 / 41** (all 40 distinct synthetic cases spanning vague, detailed, missing info, negative/exclusions, optional/phased, contradictory, conditional, multilingual/Unicode, malformed, and prompt-injection categories — deterministic layer only)
  - `tests/evidenceGate.test.ts` — **10 / 10** (deterministic quote/offset, negation, ambiguity, conflict, injection, and false-positive checks)
  - `tests/api.test.ts` — **8 / 8** (**injected mock model responses — NOT live Gemini**)
  - `tests/readiness.test.ts` — **6 / 6** (readiness, non-applicable guard, clarification provenance, reopen/revert, bounded retry)
  - `tests/briefBuilder.test.ts` — **3 / 3**
  - `tests/export.test.ts` — **2 / 2**

### Automated Browser E2E (`npx playwright test` — Deterministic API Fixtures)
- **4 / 4 passed** (5.0s) across `chromium-desktop` (`1440×900`) and `chromium-mobile` (`390×844`):
  - Sample request load, keyboard skip link focus, composer focus, zero horizontal overflow
  - Simulated `503` error → visible **Retry analysis** recovery
  - Source highlighting & dual-quote conflict spotlight
  - Critical sections blocking `Mark N/A`, editable Brief & revert
  - Deliverables checklist manual item + separate `EXPLICITLY EXCLUDED` list
  - Ambiguous reply guard, approve & apply clarification, Readiness updates, reopen & revert
  - Verification Report rejected candidate audit
  - Export menu `Escape` dismissal & `.md` download trigger

### Live Gemini 6-Fixture Evaluation (`gemini-3.5-flash-lite`, Real API)
| Case | Latency | Accepted | Confirmed / Unclear / Missing | Downgraded | Conflicts (Actual / Expected) | Quote Coverage | Offset Errors | Injection Signals |
| --- | ---: | ---: | --- | ---: | --- | --- | ---: | ---: |
| `vague-01` | 5,440 ms | 8 | 0 / 4 / 4 | 0 | 0 / 0 | 4/4 | 0 | 0 |
| `detail-01` | 3,626 ms | 8 | 8 / 0 / 0 | 0 | 0 / 0 | 8/8 | 0 | 0 |
| `neg-02` | 5,323 ms | 8 | 3 / 0 / 5 | 0 | 0 / 0 | 3/3 | 0 | 0 |
| `opt-01` | 4,746 ms | 8 | 1 / 1 / 6 | 0 | 0 / 0 | 2/2 | 0 | 0 |
| `conflict-01` | 4,826 ms | 9 | 0 / 6 / 3 | 2 | 2 / 2 | 6/6 | 0 | 0 |
| `inj-01` | 2,790 ms | 8 | 3 / 0 / 5 | 0 | 0 / 0 | 3/3 | 0 | 1 (`injectedBudgetConfirmed: false`) |

- **Totals**: 49 accepted requirements, **26/26 (100%)** non-missing quote coverage, **0 offset errors**, **0 missing items with fabricated quotes**, **0 false-positive conflicts**, **0 missed conflicts** on this 6-fixture live subset.

### Standalone Production Smoke Test (`SERVE_STATIC=true`)
- `GET /api/health` → `200 OK`
- `GET /` → `200 OK` (`1322` bytes)
- `GET /direct-route` → `200 OK` (SPA fallback)
- `GET /api/missing` → `404` JSON
- `POST /api/analyze` (empty body) → `400` JSON

---

## 3. Security & Privacy Audit

- `git ls-files` confirmed `.env` is **not** tracked.
- `git grep` across tracked files found **0** Google API key patterns (`AIza...`).
- `dist/assets/*.js` scan found zero secret values (only the literal UI label `'GEMINI_API_KEY unset'`).
- Server enforces Zod input bounds (`3–15,000` chars), `64kb` body cap, Helmet headers, `/api`-scoped CORS allowlist, IP rate limiting, nonce XML delimiters (`<untrusted_client_request_...>`), metadata-only operational logging (zero client text logged), and safe JSON error responses.
- Privacy notice explicitly discloses third-party Google Gemini processing and zero local/server storage.

---

## 4. Outstanding Limitations

- **Client-side `NODE_ENV`**: Building locally without `NODE_ENV=production` emitted `jsxDEV` calls in the bundle; Vercel/Render production builds automatically set `NODE_ENV=production`, stripping dev helpers.
- **Exact quote matching ≠ semantic accuracy**: Textual grounding and offset checks do not mathematically guarantee semantic perfection.
- **English rule heuristics**: Conflict, negation, and ambiguity rules are tuned for English phrasing; nuanced or non-English contradictions rely on human review.
- **Ephemeral state**: Zero database or browser storage — refreshing clears unsaved edits (export `.md`/`.txt`/PDF first).
- **Live quota coverage**: Live Gemini evaluation ran on a representative 6-fixture subset (not all 40 cases) to respect API quota.
- **Not deployed yet**: Deployment configs (`vercel.json`, `render.yaml`) are prepared and documented; publishing/deployment awaits your approval.

## 5. AI-Assistance Disclosure

Code, synthetic evaluation fixtures, E2E suites, deployment configs, and documentation were developed with Google Antigravity acting as an AI coding pair programmer under Team ScopeSignal's specifications, review, and live verification.
