# BriefReady

**Team ScopeSignal · CodeAtScale Hackathon**

BriefReady helps freelancers and small teams transform ambiguous, incomplete, or contradictory client requests into **evidence-backed, editable project briefs** without inventing requirements or treating assumptions as facts.

No authentication or database is required — hackathon judges can use it immediately.

---

## Key Capabilities

- **Structured Extraction via Google Gemini (`gemini-3.5-flash-lite`)**: Extracts requirements across 8 categories (*Project objective*, *Deliverables & features*, *Constraints & exclusions*, *Deadline*, *Budget*, *Client responsibilities*, *Developer responsibilities*, *Acceptance criteria*) using structured JSON schema output.
- **Independent Evidence Gate (`shared/evidenceGate.ts`)**: Deterministic verification layer separate from AI generation:
  - Requires exact verbatim source quotations and verified `[start, end)` offsets for `Confirmed` and `Unclear` items.
  - Rejects missing, paraphrased, or duplicate candidates into an auditable **Verification Report**.
  - Strips accidental quotes from `Missing` items and marks gaps **`To be confirmed`**.
  - Detects negation/exclusion omissions (`negation_risk`), category-calibrated ambiguity terms (`ASAP`, `rough estimate`, `maybe`, `flexible`), and cross-sentence / intra-sentence **conflicts** while guarding against false positives (optional maintenance retainers, phased delivery, conditional scope).
  - Flags embedded prompt-injection signals and displays an explicit semantic-accuracy disclaimer.
- **Interactive Source Highlighting**: Sticky serif **Original source** panel linked two-way to findings, brief quotes, exclusions, and conflicts (including simultaneous dual-quote highlighting).
- **Editable 8-Section Brief, Checklist & Questions**:
  - Brief populated strictly from confirmed findings; unresolved items stay `"To be confirmed"`.
  - Actionable deliverables checklist derived from confirmed deliverables only; explicit exclusions stay strictly separate.
  - Prioritised (`High` / `Medium` / `Low`) client clarification questions with transparent rules, immutable original quotes, ambiguity guards on client replies, explicit **Approve & apply to brief**, and **Reopen & revert**.
- **Transparent Scope Readiness Assessment**: Honest `resolved / applicable sections` ratio (no arbitrary weights). Critical sections (`Objective`, `Deliverables`, `Budget`, `Timeline`) cannot be hidden as `N/A`.
- **Copy, Download & Print**: One-click copy for brief, checklist, individual questions, or all questions; Markdown (`.md`) and Plain Text (`.txt`) downloads; dedicated `@media print` layout for Save-as-PDF.

---

## Quick Start (Local Development)

```bash
npm install
copy .env.example .env   # add GEMINI_API_KEY (server-side only; never VITE_*)
npm run dev
```

- Frontend: `http://localhost:5173` (proxies `/api` → `http://127.0.0.1:3001`)
- Backend API: `http://localhost:3001` (`GET /api/health`)

## Scripts

```bash
npm run dev          # Express API + Vite dev server
npm run lint         # ESLint across src/, server/, shared/, tests/, e2e/
npm run typecheck    # Strict TypeScript check (client + server)
npm test             # Vitest unit, API mock, and 40-case synthetic eval tests
npm run test:e2e     # Playwright desktop + mobile E2E tests (deterministic fixtures)
npm run build        # Production build (dist/ + dist-server/)
npm start            # Run compiled Express server (supports SERVE_STATIC=true)
```

---

## Production Deployment

### Backend on Render (`render.yaml`)
1. Connect the repository on Render using the included `render.yaml` Blueprint.
2. Configure environment variables:
   - `GEMINI_API_KEY` — secret key from Google AI Studio (server-side only)
   - `GEMINI_MODEL` — defaults to `gemini-3.5-flash-lite`
   - `ALLOWED_ORIGINS` — exact Vercel frontend origin(s), comma-separated (e.g. `https://briefready.vercel.app`)
   - `SERVE_STATIC` — `false` (Vercel serves the frontend)
3. Render monitors `GET /api/health`.

### Frontend on Vercel (`vercel.json`)
1. Import the repository into Vercel (auto-detects Vite + `vercel.json`).
2. Set `VITE_API_BASE_URL` to your Render API URL (e.g. `https://briefready-api.onrender.com`).
3. Deploy — `vercel.json` sets security headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`) and SPA rewrites.

> **Security:** Never expose `GEMINI_API_KEY` in Vercel or any `VITE_*` variable.

---

## Security & Privacy

- Client requests are sent to Google's Gemini API through the Express backend only when the user clicks **Analyse request**.
- Zero database, zero browser storage persistence, and structured operational logs omit raw client request text and secrets.
- Enforces Zod validation (`3–15,000` chars), `64kb` JSON payload cap, Helmet security headers, `/api`-scoped CORS allowlist, IP rate limiting, nonce XML delimiters (`<untrusted_client_request_...>`) against prompt injection, and safe JSON error responses without stack traces.

---

## Known Limitations & Phase Notes

- **Exact quote matching ≠ semantic accuracy:** Quote offsets prove verbatim grounding, not semantic perfection. Human review remains essential.
- **Ephemeral session state:** No database/localStorage persistence; export `.md`/`.txt`/PDF before closing or refreshing.
- **Finite English heuristics:** Conflict, negation, and ambiguity rules cover common English patterns and may miss subtle domain-specific or non-English phrasing.
- **Transient upstream errors:** Gemini API occasionally returns transient `503` responses; BriefReady retries once with bounded backoff and exposes a manual **Retry analysis** button without fabricating results.
- See [docs/PHASE_6_AUDIT_REPORT.md](docs/PHASE_6_AUDIT_REPORT.md) for the full quality, security, 40-case deterministic evaluation, and live Gemini audit report.

## Truthful AI-Assistance Disclosure

Runtime requirement extraction uses Google's Gemini API (`gemini-3.5-flash-lite`) when configured, with every candidate output independently checked by BriefReady's deterministic Evidence Gate. Code scaffolding, test suites, synthetic evaluation fixtures, and documentation were developed with Google Antigravity acting as an AI coding pair programmer under Team ScopeSignal's direction, review, and verification.
