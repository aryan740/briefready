# BriefReady — Architecture Documentation

**Team ScopeSignal · CodeAtScale Hackathon**

## System Overview

BriefReady separates **AI extraction** from **deterministic verification** so ungrounded statements cannot reach the editable brief, checklist, or client-facing exports.

```mermaid
flowchart LR
    U["User pastes client request"] --> FE["React + Vite SPA (Vercel)"]
    FE -->|"POST /api/analyze"| API["Express API (Render)"]
    API --> SEC["Zod Bounds · 64kb Cap · CORS · Rate Limit"]
    SEC --> PROMPT["Nonce XML Boundary<br/><untrusted_client_request_...>"]
    PROMPT --> GEM["Google Gemini (gemini-3.5-flash-lite)<br/>Structured JSON + Bounded Retry"]
    GEM --> ZOD["Zod Candidate Schema Validation"]
    ZOD --> GATE["Independent Evidence Gate<br/>(shared/evidenceGate.ts)"]
    GATE --> BUILD["Brief, Checklist & Questions<br/>(shared/briefBuilder.ts)"]
    BUILD --> READY["Scope Readiness<br/>(shared/readiness.ts)"]
    READY --> FE
```

## Repository Structure

```text
briefready/
├── src/                        # React 19 + Vite 6 + Tailwind v4 frontend
│   ├── components/
│   │   ├── AnalysisWorkbench.tsx
│   │   ├── BriefTab.tsx
│   │   ├── ChecklistTab.tsx
│   │   ├── Footer.tsx
│   │   ├── Header.tsx
│   │   ├── PrintBrief.tsx
│   │   ├── QuestionsTab.tsx
│   │   ├── ReadinessStrip.tsx
│   │   ├── RequestComposer.tsx
│   │   ├── SampleList.tsx
│   │   ├── SourceViewer.tsx
│   │   └── VerificationReportPanel.tsx
│   ├── data/sampleRequests.ts
│   ├── lib/                    # Typed API client, validation, clipboard/download
│   └── styles/tokens.css       # Editorial palette & @media print styles
├── server/                     # Express 4 + TypeScript backend
│   ├── index.ts                # HTTP entrypoint
│   ├── app.ts                  # Helmet, /api CORS, rate limit, routes, SERVE_STATIC
│   ├── config.ts               # Server-side env config (never exposed to browser)
│   ├── prompt.ts               # Anti-injection prompt & Gemini responseSchema
│   └── gemini.ts               # @google/genai client + bounded transient retry
├── shared/                     # Isomorphic TypeScript core shared by client & server
│   ├── schemas.ts              # Zod request, candidate, gate & response schemas
│   ├── evidenceGate.ts         # Deterministic quote/offset, negation, ambiguity & conflict checks
│   ├── briefBuilder.ts         # 8-section brief, checklist, exclusions & prioritised Q&A
│   ├── readiness.ts            # Transparent resolved/applicable readiness assessment
│   └── export.ts               # Markdown, plain-text, checklist & question formatters
├── tests/                      # Vitest unit, mock API & 40-case synthetic evaluation suite
├── e2e/briefready.spec.ts      # Playwright desktop & mobile E2E (deterministic fixtures)
├── docs/                       # Phase notes, audit report, screenshots & submission sheet
├── vercel.json                 # Vercel SPA deployment & HTTP security headers
└── render.yaml                 # Render web service blueprint & /api/health probe
```

## Independent Evidence Gate Pipeline

1. **Deduplication** — removes duplicate `(category, status, title)` candidates (`duplicate_claim`).
2. **Missing-item hygiene** — strips accidental quotes on `missing` items (`missingEvidenceStripped`) and ensures `"To be confirmed"` appears in the statement.
3. **Verbatim quote & offset validation** — requires exact substring matches inside `sourceText` for `confirmed` and `unclear` items, computing `[start, end)` character offsets. Rejects missing or paraphrased quotes into `rejectedRequirements`.
4. **Negation checks** — flags explicit negations/exclusions omitted from the requirement title/statement (`negation_risk`) and downgrades `confirmed → unclear`.
5. **Category-calibrated ambiguity checks** — flags hedged wording (`ASAP`, `soon`, `ideally`, `flexible`, `rough estimate`, `maybe`, `undecided`, `if time allows`, `explore`) and downgrades only when relevant to the category so deliverables aren't falsely invalidated by timing qualifiers.
6. **Deterministic conflict detection** — checks cross-sentence and intra-sentence contrast clauses for scope, deadline, budget, and timezone contradictions while guarding against false positives (optional maintenance retainers, phased delivery, conditional scope). High-severity overlaps downgrade `confirmed → unclear`.
7. **Prompt-injection signal detection** — flags instruction-override, forced-confirmation, role-hijack, and credential-exfiltration phrasing inside `verificationReport.promptInjectionSignals`.
8. **Semantic accuracy disclaimer** — included on every response, report view, and export.

## Scope Readiness & Clarification Provenance

- **Readiness ratio**: `resolvedSections / applicableSections` across the 8 brief sections (`Objective`, `Deliverables and features`, `Scope exclusions`, `Budget`, `Timeline`, `Client responsibilities`, `Developer responsibilities`, `Acceptance criteria`).
- **Critical section guard**: `Objective`, `Deliverables and features`, `Budget`, and `Timeline` cannot be marked `N/A`.
- **Immutable original source**: `result.sourceText` and `section.evidenceRefs` are never modified by user edits or client replies.
- **Separate post-intake provenance**: Approved clarification replies live in `section.clarifications` and carry distinct **`Client clarification`** badges; manual additions carry **`Manual — not from client request`**.
- **Ambiguity guard on replies**: Tentative client answers trigger warnings and remain unresolved until clarified.

## Security Boundaries

| Layer | Control |
| --- | --- |
| Secret isolation | `GEMINI_API_KEY` read only in `server/config.ts`; excluded from Git, logs, `/api/health`, and `VITE_*` |
| Input validation | Zod `AnalyzeRequestSchema` (`3–15,000` chars, requires letters/numbers) + `64kb` JSON cap |
| Transport & headers | Helmet headers (Express) + `nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy` (Vercel) |
| CORS | Strict `ALLOWED_ORIGINS` allowlist scoped to `/api` routes (+ same-origin check when `SERVE_STATIC=true`) |
| Rate limiting | In-memory IP rate limit on `POST /api/analyze` (default `20` req / `15` min) |
| Prompt injection | Per-request randomized nonce XML delimiters (`<untrusted_client_request_...>`) + strict anti-instruction prompt |
| Privacy | Zero database, zero browser storage persistence, metadata-only operational logs |
| Error safety | Structured JSON error codes; never leaks stack traces, API keys, or simulated success |

## Production Deployment Topology

- **Frontend (Vercel)**: Builds `dist/` via `npm run build:client`, uses `VITE_API_BASE_URL` pointing at Render, sets security headers and SPA rewrites via `vercel.json`.
- **Backend (Render)**: Runs `npm install --include=dev && npm run build:server` then `npm start` (`node dist-server/server/index.js`). Monitors `GET /api/health`. `SERVE_STATIC=false`.
- **Public judge access**: Zero authentication required.
