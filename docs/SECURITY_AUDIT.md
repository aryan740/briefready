# BriefReady — Final Production Security Audit

**Team ScopeSignal · CodeAtScale Hackathon**  
**Date:** 2026-12-31

## 1. Vulnerability Audit & Remediation

### Before Upgrades (Reported by Render & `npm audit`)

| Package | Severity | Scope | Advisory | Production Impact |
| --- | --- | --- | --- | --- |
| `zod` (`< 4.6.6`, installed `3.25.76`) | **High** | Runtime (`dependencies`) | `GHSA-mrhx-c7xc-m3w5` — memory exhaustion on oversized constrained collections | **Yes** — used directly in client and server schema validation |
| `tinypool` (`<= 2.1.1`) | **Critical** (×2) | Dev-only (`devDependencies` via `vitest@3`) | `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr` — prototype pollution gadget to RCE | **No** — never imported at runtime; only present during `npm install --include=dev` |
| `@vitest/mocker` (`<= 4.1.11`) | **Moderate** | Dev-only (`devDependencies` via `vitest@3`) | `GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8` — path traversal / code injection | **No** — never imported at runtime |

### Minimal Compatible Upgrades Applied (No `npm audit fix --force`)

- **`zod` → `4.6.7`**: Updated the single v3-specific option in `shared/schemas.ts` (`required_error` → `error`).
- **`vitest` → `5.1.2`**: Upgraded test runner (removed 22 transitive packages and updated `engines.node` to `>=22.12.0` to match Vitest 5 requirements; verified compatible with Vite 6.4.6 and Node 24.19.0).

### After Upgrades

- `npm audit`: **0 vulnerabilities**
- `npm audit --omit=dev`: **0 vulnerabilities**

## 2. Production API Error Message Fix

Updated `src/lib/api.ts` so network failures use `import.meta.env.DEV`:
- **Development:** *"Unable to reach the BriefReady API. Start the backend server (npm run dev:server) and try again."*
- **Production:** *"Unable to reach the BriefReady service right now. Please wait a moment and try again."*

Verified `npm run dev:server` does **not** appear anywhere in `dist/assets/*.js` (`DEV_SERVER_MSG_IN_PROD=False`).

## 3. Additional Security Controls Verified

- **Secrets:** Boolean check verified configured `GEMINI_API_KEY` is absent from Git history, tracked files, and production bundles. `.env` remains gitignored.
- **API hardening:** Zod bounds (`3–15,000` chars), `64kb` body cap, Helmet headers, `/api`-scoped CORS allowlist, IP rate limiting, randomized nonce XML prompt delimiters, metadata-only operational logging, and safe JSON error handling.

## 4. Verification Results

- `npm run lint` (`eslint .`): **0 errors, 0 warnings**
- `npm run typecheck`: **0 errors** (client + server)
- `npm test` (`vitest@5.1.2`): **71 / 71 passed** across 6 test files
- `NODE_ENV=production npm run build`: **Passed** (`vendor-zod` 89.45 kB / 25.55 kB gzip, `index` 239.25 kB / 75.54 kB gzip, `AnalysisWorkbench` 86.77 kB / 20.81 kB gzip, server compiled to `dist-server/`)
- `npx playwright test`: **4 / 4 passed** (desktop `1440×900` + mobile `390×844`, deterministic API fixtures)

## 5. Remaining Advisories / Notes

- **Dependency advisories remaining:** None (`0` across both full and production-only audits).
- **Build notice:** Vite logs 2 benign Rollup comment-position notices inside `node_modules/zod/v4/core/{util,regexes}.js` during minification; build succeeds with no runtime impact.
- **Node version:** `package.json` `engines.node` is now `>=22.12.0` (compatible with modern Render & Vercel Node 22/24 runtimes).
