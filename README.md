# BriefReady

**Team ScopeSignal · CodeAtScale Hackathon**

BriefReady helps freelancers and small teams turn ambiguous client requests into evidence-backed project briefs without inventing requirements.

> **Current status: Phase 1 — Foundation and initial request intake interface only.**  
> Backend extraction, AI integration, and the independent Evidence Gate are intentionally deferred to Phase 2. No simulated analysis runs in Phase 1.

## Phase 1 Scope

- Fresh React 19, Vite 6, TypeScript, Tailwind CSS v4, and ESLint 9 setup with minimal dependencies.
- Consistent design system tokens in `src/styles/tokens.css` using midnight navy (`#101C2C`), warm ivory (`#F7F5EE`), lime green (`#C4F55D`), and teal (`#087E75`).
- Editorial two-column project request intake interface (stacks cleanly on mobile).
- Live client-side validation accepting meaningful short requests (e.g. `"Need a website ASAP"`) while protecting against empty or oversized (`> 15,000` chars) input, with character/word counters, accessible `aria-live` status updates, skip-navigation link, focus-visible styling, and keyboard focus management.
- Working **Clear** and **Copy text** utilities (no dead or fake submit buttons).
- Three fictional, clearly labelled sample requests demonstrating common ambiguity patterns.

## Project Structure

```text
briefready/
├── docs/
│   └── PHASE_1_NOTES.md       # Technical decisions, design tokens & AI disclosure
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── Footer.tsx
│   │   ├── Header.tsx
│   │   ├── RequestComposer.tsx
│   │   └── SampleList.tsx
│   ├── data/
│   │   └── sampleRequests.ts  # 3 clearly labelled fictional samples
│   ├── lib/
│   │   └── requestValidation.ts
│   ├── styles/
│   │   └── tokens.css         # Tailwind v4 @theme design system tokens
│   ├── App.tsx
│   ├── main.tsx
│   └── vite-env.d.ts
├── eslint.config.js
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Scripts

```bash
npm install
npm run dev        # Start local Vite dev server (http://localhost:5173)
npm run lint       # Run ESLint across TypeScript/TSX files
npm run typecheck  # Run strict TypeScript type check
npm run build      # Produce production bundle in dist/
npm run preview    # Preview production bundle locally
```

## Documentation & AI-Assistance Disclosure

See [docs/PHASE_1_NOTES.md](docs/PHASE_1_NOTES.md) for architectural rationale, accessibility choices, known limitations, and truthful disclosure of AI coding-assistant usage.
