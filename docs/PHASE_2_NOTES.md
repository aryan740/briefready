# Phase 2 Engineering Notes

**BriefReady — Team ScopeSignal (CodeAtScale Hackathon)**

## Extracted Requirement Domains (8 Categories)

Every candidate extraction uses the shared Zod `RequirementCategorySchema` in `shared/schemas.ts`:

1. `objective` — Project objective
2. `deliverables_features` — Deliverables and features
3. `constraints_exclusions` — Constraints and exclusions
4. `deadline` — Deadline
5. `budget` — Budget
6. `client_responsibilities` — Client responsibilities
7. `developer_responsibilities` — Developer responsibilities
8. `acceptance_criteria` — Acceptance criteria

Each item is classified as `confirmed`, `unclear`, or `missing`.

## Verification Scope (Mock Tests vs. Live Gemini)

- **Automated tests (`tests/api.test.ts`)** inject a mock `ModelAnalyzer` into `createApp({ analyzer })` to verify HTTP status codes, Zod validation, prompt boundary generation, malformed JSON handling, schema mismatch handling, timeouts, upstream failures, rate limiting, CORS, and unsupported-quote rejection.
- These tests **do not** contact Google's live Gemini API. Live Gemini extraction requires a valid `GEMINI_API_KEY` inside `.env`.

## Security Controls Added in Phase 2

- `GEMINI_API_KEY` lives exclusively in `server/config.ts` and is never exposed in `/api/health`, API error messages, or `VITE_*` variables.
- Helmet HTTP security headers, `/api`-scoped CORS allowlist, `64kb` JSON payload cap, and `express-rate-limit` on `POST /api/analyze`.
- Randomized per-request nonce XML delimiters (`<untrusted_client_request_...>`) isolate pasted client text from the system prompt.
- Privacy-safe operational logging omits raw client request text and secrets.
- Honest error responses (`400`, `413`, `429`, `502`, `503`, `504`) — no fake or simulated fallback response is returned when Gemini is missing or unavailable.

## Known Limitations (Phase 2)

- **Basic quote check only:** `shared/quoteValidation.ts` checks exact verbatim substring presence and strips evidence from `missing` items. Negation-flip detection, conflict detection, provenance tracking, editable briefs, readiness scoring, and exports are intentionally left for Phase 3.
- **No live Gemini verification in this environment:** Without a configured `GEMINI_API_KEY`, live end-to-end calls to Google's API were not executed here; only the honest `503 missing_key` path and mock-injected tests were verified.
- **Single-process rate limiting:** `express-rate-limit` uses in-memory storage, appropriate for a lightweight hackathon service without a database.

## AI-Assistance Disclosure

Phase 2 backend architecture, shared Zod schemas, prompt-injection hardening, test suites, and documentation were developed with Google Antigravity acting as an AI coding pair programmer under Team ScopeSignal's specifications and review.
