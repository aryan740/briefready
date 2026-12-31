# BriefReady

**Team ScopeSignal · CodeAtScale Hackathon**

BriefReady helps freelancers and small teams turn ambiguous client requests into evidence-backed project briefs without inventing requirements.

> **Current status: Phase 3 — Live Gemini (`gemini-3.5-flash-lite`) integration, independent Evidence Gate, conflict/negation/ambiguity checks, interactive source highlighting, and verification report.**  
> Editing, checklists, client Q&A, readiness scoring, and exports are planned for the next phase.

## What's Included Through Phase 2

- **Frontend (`src/`)**: React 19, Vite 6, TypeScript, Tailwind CSS v4, ESLint 9. Editorial intake UI accepting meaningful short requests (e.g. `"Need a website ASAP"`), live character/word counts, clearly labelled sample requests, working **Clear** / **Copy text**, third-party AI privacy disclosure, and honest Phase 2 API submission + preview.
- **Shared contracts (`shared/`)**:
  - `shared/schemas.ts` — Zod schemas for requests, 8 extracted requirement categories, classifications (`confirmed`, `unclear`, `missing`), rejections, health, and errors.
  - `shared/quoteValidation.ts` — Phase 2 basic verbatim quote verification (rejects missing/non-verbatim quotes on `confirmed`/`unclear`, strips accidental quotes from `missing`, enforces `"To be confirmed"`).
- **Backend (`server/`)**:
  - `GET /api/health` — operational status and `aiConfigured` boolean (never exposes keys).
  - `POST /api/analyze` — Zod validation, Helmet headers, `/api` CORS allowlist, `64kb` body cap, IP rate limiting, nonce-tagged untrusted-data prompt boundaries, `@google/genai` structured JSON output, timeout handling, and strict error codes (`400`, `413`, `429`, `502`, `503`, `504`). Never simulates successful AI responses when unavailable.
- **Tests (`tests/`)**: Vitest unit tests + Supertest API integration tests using injected mock model responses (explicitly distinct from live Gemini verification).

## Project Structure

```text
briefready/
├── docs/
│   ├── PHASE_1_NOTES.md
│   └── PHASE_2_NOTES.md
├── public/
│   └── favicon.svg
├── server/
│   ├── app.ts
│   ├── config.ts
│   ├── gemini.ts
│   ├── index.ts
│   └── prompt.ts
├── shared/
│   ├── quoteValidation.ts
│   └── schemas.ts
├── src/
│   ├── components/
│   │   ├── AnalysisPreview.tsx
│   │   ├── Footer.tsx
│   │   ├── Header.tsx
│   │   ├── RequestComposer.tsx
│   │   └── SampleList.tsx
│   ├── data/
│   │   └── sampleRequests.ts
│   ├── lib/
│   │   ├── api.ts
│   │   └── requestValidation.ts
│   ├── styles/
│   │   └── tokens.css
│   ├── App.tsx
│   ├── main.tsx
│   └── vite-env.d.ts
├── tests/
│   ├── api.test.ts
│   └── quoteValidation.test.ts
├── .env.example
├── eslint.config.js
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.server.json
├── vite.config.ts
└── vitest.config.ts
```

## Environment Setup

Copy `.env.example` to `.env`:

```bash
copy .env.example .env
```

Set `GEMINI_API_KEY` (server-side only — never prefix with `VITE_`) in `.env` using a key from [Google AI Studio](https://aistudio.google.com/). Leaving it blank lets you verify the API's honest `503 missing_key` error path.

## Scripts

```bash
npm install
npm run dev          # Run Express API (:3001) and Vite client (:5173) together
npm run dev:server   # Express API only
npm run dev:client   # Vite client only (proxies /api -> 127.0.0.1:3001)
npm run lint         # ESLint across src/, server/, shared/, and tests/
npm run typecheck    # Strict TypeScript check for client and server
npm run test         # Vitest unit & mock API integration tests
npm run build        # Build dist/ (client) and dist-server/ (server)
npm start            # Run compiled server (dist-server/server/index.js)
```

## Privacy & Security

- Client text is submitted to Google's Gemini API through the Express backend only when the user clicks **Analyse request**.
- BriefReady has no database and never logs or persists raw client request bodies (structured logs record only event name, engine, character length, counts, and duration).
- Pasted client text is wrapped in randomized nonce XML delimiters (`<untrusted_client_request_...>`) and treated strictly as untrusted data.

See [docs/PHASE_2_NOTES.md](docs/PHASE_2_NOTES.md) for architecture details, test disclosures, limitations, and AI-assistance notes.
