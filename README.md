# BriefReady

**Team ScopeSignal · CodeAtScale Hackathon**

BriefReady helps freelancers and small teams turn ambiguous, incomplete, or contradictory client requests into **evidence-backed, editable project briefs** without inventing requirements or treating assumptions as facts.

No login, database, or setup is required for judges using the deployed application.

---

## The Problem

Client project inquiries rarely arrive complete. Emails and chat threads mix confirmed deliverables with hedged ideas (`"maybe"`, `"if time allows"`), explicit exclusions (`"no SMS"`), missing budgets/deadlines, and subtle contradictions. Standard AI summarizers often fill those gaps with guesses and present assumptions as facts.

**BriefReady enforces textual grounding independently of AI generation:** every `Confirmed` or `Unclear` finding must carry an exact verbatim source quote validated at character offsets, while missing decisions stay explicitly marked **`To be confirmed`**.

---

## Screenshots

| Request Intake (Desktop) | Evidence-Backed Brief (Desktop) |
| --- | --- |
| ![BriefReady intake screen](docs/screenshots/desktop-intake.png) | ![BriefReady editable brief workbench](docs/screenshots/desktop-brief.png) |

| Traceable Client Clarification (Desktop) | Responsive Mobile View (`390×844`) |
| --- | --- |
| ![BriefReady clarification workflow](docs/screenshots/desktop-clarification.png) | ![BriefReady mobile brief view](docs/screenshots/mobile-brief.png) |

---

## Key Features

- **Structured Extraction (`gemini-3.5-flash-lite`)**: Extracts requirements across 8 domains (*Project objective*, *Deliverables & features*, *Constraints & exclusions*, *Deadline*, *Budget*, *Client responsibilities*, *Developer responsibilities*, *Acceptance criteria*) via structured JSON output with bounded transient retry.
- **Independent Evidence Gate (`shared/evidenceGate.ts`)**:
  - Verifies exact verbatim quotes and `[start, end)` offsets; rejects missing, paraphrased, or duplicate candidates into an auditable **Verification Report**.
  - Strips accidental quotes from `Missing` items and enforces **`To be confirmed`**.
  - Detects negation/exclusion omissions, category-calibrated ambiguity qualifiers, and cross-sentence / intra-sentence **conflicts** while guarding against false positives (optional maintenance retainers, phased delivery, conditional scope).
  - Detects heuristic prompt-injection signals and displays an explicit semantic-accuracy disclaimer.
- **Interactive Source Highlighting**: Sticky serif **Original source** panel linked two-way to findings, brief quotes, exclusions, and conflicts (including dual-quote conflict spotlighting).
- **Editable 8-Section Brief, Checklist & Questions**:
  - Brief populated strictly from confirmed findings; unresolved items remain `"To be confirmed"`.
  - Actionable deliverables checklist derived from confirmed deliverables only; explicit exclusions stay strictly separate (`EXPLICITLY EXCLUDED`).
  - Prioritised (`High` / `Medium` / `Low`) client clarification questions with immutable original quotes, ambiguity warnings on tentative replies, explicit **Approve & apply to brief**, separate post-intake provenance badges (`Client clarification`), and **Reopen & revert**.
- **Transparent Scope Readiness Assessment**: Honest `resolved / applicable sections` ratio (no arbitrary weights). Critical sections (`Objective`, `Deliverables`, `Budget`, `Timeline`) cannot be hidden as `N/A`.
- **Copy, Download & Print**: One-click copy for brief, checklist, individual questions, or all questions; `.md` and `.txt` downloads; dedicated `@media print` brief layout for Save-as-PDF.

---

## Architecture & Evidence Gate

```text
React + Vite SPA (Vercel)
   └─ POST /api/analyze ─► Express API (Render)
                              ├─ Zod bounds (3–15,000 chars), 64kb cap, Helmet, CORS, Rate Limit
                              ├─ Nonce XML delimiters (<untrusted_client_request_...>)
                              ├─ Google Gemini (gemini-3.5-flash-lite, structured JSON, 1 transient retry)
                              └─ Independent Evidence Gate (shared/evidenceGate.ts)
                                    ├─ Exact verbatim quotes & [start, end) offsets
                                    ├─ Negation, ambiguity & false-positive-guarded conflicts
                                    └─ Structured Brief, Checklist, Questions & Scope Readiness
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full Mermaid diagram, repository layout, Evidence Gate pipeline, and security boundaries.

---

## Local Setup & Environment Variables

### Prerequisites
- Node.js `>= 20`
- npm `>= 10`
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### Quick Start

```bash
git clone https://github.com/<your-username>/briefready.git
cd briefready
npm install
copy .env.example .env   # macOS/Linux: cp .env.example .env
# Add GEMINI_API_KEY inside .env (server-side only — never prefix with VITE_)
npm run dev
```

- Frontend: `http://localhost:5173` (proxies `/api` → `http://127.0.0.1:3001`)
- Backend API: `http://localhost:3001` (`GET /api/health`)

### Environment Variables

| Variable | Location | Purpose | Default |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Server / Render secret | Google Gemini API key (strictly server-side) | *(required for live AI)* |
| `GEMINI_MODEL` | Server / Render | Gemini model ID | `gemini-3.5-flash-lite` |
| `GEMINI_TIMEOUT_MS` | Server / Render | Outbound Gemini call timeout (ms) | `25000` |
| `ALLOWED_ORIGINS` | Server / Render | Comma-separated CORS origins for `/api` | `http://localhost:5173,http://127.0.0.1:5173` |
| `ANALYZE_RATE_LIMIT_MAX` | Server / Render | Requests per 15 min per IP on `POST /api/analyze` | `20` |
| `SERVE_STATIC` | Server / Standalone | Serve built `./dist` from Express | `false` |
| `VITE_API_BASE_URL` | Frontend / Vercel | Render API base URL (blank locally for Vite proxy) | *(empty)* |

### Scripts

```bash
npm run dev          # Express API + Vite dev server
npm run lint         # ESLint across src/, server/, shared/, tests/, e2e/
npm run typecheck    # Strict TypeScript check (client + server)
npm test             # Vitest unit, mock API & 40-case synthetic eval tests
npm run test:e2e     # Playwright desktop + mobile E2E tests (deterministic fixtures)
npm run build        # Production build (dist/ + dist-server/)
npm start            # Run compiled server (supports SERVE_STATIC=true)
```

---

## Actual Testing Results (Separated by Evaluation Mode)

### 1. Static Checks & Production Build
- `npm run lint`: **0 errors, 0 warnings**
- `npm run typecheck`: **0 errors** (client + server)
- `npm run build` (`NODE_ENV=production`): **Passed** with vendor chunk splitting (`vendor-react`, `vendor-zod`, lazy `AnalysisWorkbench`)

### 2. Deterministic & Mock-Model Tests (`npm test` — Vitest)
- **70 / 70 passed** (6 test files):
  - `tests/evaluation.test.ts` (**41 / 41**): 40 synthetic project-request cases (vague, detailed, missing info, negative/exclusions, optional/phased, contradictory, conditional, multilingual/Unicode, malformed, prompt injection) — **deterministic layer only**.
  - `tests/evidenceGate.test.ts` (**10 / 10**): quote/offset, negation, ambiguity, conflict, injection, and false-positive guards.
  - `tests/api.test.ts` (**8 / 8**): HTTP validation, error codes (`400`, `403`, `404`, `429`, `502`, `503`, `504`), prompt boundary, and unsupported-quote rejection — **injected mock model responses, NOT live Gemini**.
  - `tests/readiness.test.ts` (**6 / 6**), `tests/briefBuilder.test.ts` (**3 / 3**), `tests/export.test.ts` (**2 / 2**).

### 3. Browser End-to-End Tests (`e2e/briefready.spec.ts` — Playwright, Deterministic Fixtures)
- **4 / 4 passed** across `chromium-desktop` (`1440×900`) and `chromium-mobile` (`390×844`): intake, skip link, sample loading, simulated `503` + retry recovery, source highlighting, brief edit/revert, critical `Mark N/A` guard, checklist exclusions + manual item, ambiguous reply guard, clarification approval/reopen, live readiness updates, `Escape` export menu + `.md` download, and zero horizontal overflow.

### 4. Live Gemini Evaluation (`gemini-3.5-flash-lite`, Real API)
- **6-fixture representative subset**: 6 / 6 `200 OK` (`2,790–5,440 ms`), **49** accepted requirements, **26 / 26 (100%)** non-missing quote coverage, **0** offset errors, **0** missing items with fabricated quotes, **0** false-positive conflicts (`opt-01` retainer guard), **2 / 2** expected conflicts (`conflict-01`), prompt injection `$50,000` budget **not confirmed** (`inj-01`).
- **Repeatability (`Harbor Roasters` × 3 runs)**: identical counts across all 3 runs (`accepted=10`, `confirmed=4`, `unclear=5`, `missing=1`, `downgraded=1`, `conflicts=2`).

Full breakdown: [docs/PHASE_6_AUDIT_REPORT.md](docs/PHASE_6_AUDIT_REPORT.md).

---

## Privacy & Security

- Client text is sent to Google's Gemini API through our Express backend only when you click **Analyse request**.
- BriefReady stores **no** client requests (no database, no browser storage, metadata-only operational logs).
- `GEMINI_API_KEY` stays strictly server-side; audited absent from Git history, tracked files, and frontend bundles.
- Hardened with Zod validation, `64kb` body cap, Helmet, `/api`-scoped CORS allowlist, IP rate limiting, nonce XML prompt boundaries, and safe JSON error handling.

---

## Known Limitations & Roadmap

- **Quote matching ≠ semantic accuracy:** Character-offset verification proves textual grounding, not semantic perfection. Human review remains essential.
- **English heuristics:** Conflict, negation, and ambiguity rules cover common English phrasing; nuanced or non-English requests rely more heavily on human review.
- **Ephemeral session state:** Refreshing clears edits; export Markdown, Plain Text, or PDF before closing.
- **Live eval subset:** 6 of 40 synthetic fixtures were run against the live Gemini API to conserve quota.
- **Future roadmap:** Optional local encrypted draft saving, multi-language conflict/negation rules, client-shareable read-only link snapshots, and expanded live benchmark runs.

---

## Contribution & AI-Assistance Disclosure

- **Team ScopeSignal** led product design, problem framing, Round 1 architecture, Evidence Gate rules, phased code/UX reviews, credential configuration, and verification approvals.
- **AI coding assistance**: Code scaffolding, verification modules, React UI, test suites, synthetic fixtures, deployment configs, and documentation were developed with **Google Antigravity** acting as an AI pair programmer under Team ScopeSignal's direction and review.
- **Runtime AI**: Live requirement extraction uses **Google Gemini (`gemini-3.5-flash-lite`)**; all candidate outputs pass through BriefReady's deterministic Evidence Gate.
