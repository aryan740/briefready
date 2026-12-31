# Phase 4 Engineering Notes

**BriefReady — Team ScopeSignal (CodeAtScale Hackathon)**

## What Phase 4 Adds

1. **Deterministic Brief Synthesis (`shared/briefBuilder.ts`)**
   - Organises verified findings into 8 sections: *Project objective*, *Deliverables and features*, *Scope exclusions*, *Budget*, *Timeline*, *Client responsibilities*, *Developer responsibilities*, and *Acceptance criteria*.
   - Populates commitments strictly from `status === 'confirmed'` Evidence-Gate-verified findings.
   - Any missing, unclear, conflicting, or rejected item stays **`To be confirmed`** rather than being treated as a commitment.

2. **Deliverables Checklist + Separate Scope Exclusions**
   - Actionable checklist items come strictly from confirmed `deliverables_features` findings (splitting multi-line bullets with exact sub-offsets when verbatim inside `sourceText`).
   - Hard exclusion filter prevents explicit negations (`do not include`, `no SMS`, `no payments`, `no medical records`, `no mobile app`) from entering required deliverables.
   - Explicit exclusions render in a dedicated **Explicitly Excluded** section preserving their original quotes and offsets.

3. **Prioritised Client Clarification Questions**
   - Generated deterministically from conflicts (`High`), missing items, and unclear/flagged items.
   - Transparent priority rules (`High`: conflicts, budget, deadline, objective, deliverables; `Medium`: client/developer responsibilities, acceptance criteria; `Low`: general boundary/exclusion checks).
   - Deduplicates conflict-overlapping spans so clients are not asked the same question twice.
   - Supports inline editing, revert-to-original, optional client reply recording (preserving original quotes), resolution toggle, manual additions, single-question copy, and copy-all.

4. **Editing & Provenance**
   - Original client request (`result.sourceText`) is strictly immutable.
   - Manual edits switch badges to **`Edited manually`** with one-click **Revert** to original verified values.
   - Manually added deliverables/questions carry **`Manual — not from client request`** and `evidence: null` so they never masquerade as client quotes.
   - Edits in one tab never silently delete user-entered data in another tab.

5. **Copy, Export & Print**
   - Working one-click copy for complete brief (Markdown), checklist (including exclusions), all questions, or individual questions.
   - File downloads for Markdown (`.md`) and Plain Text (`.txt`) preserving `"To be confirmed"`, exclusions, `[Manually edited]`, `[Added manually — not from client request]`, and the semantic accuracy disclaimer.
   - Dedicated print-only component (`PrintBrief.tsx`) + `@media print` CSS for clean Save-as-PDF output across all 8 sections.

6. **Bundle Code-Splitting**
   - `AnalysisWorkbench` is lazy-loaded via `React.lazy` in `src/App.tsx`, keeping the initial intake bundle fast and resolving Vite's chunk-size advisory.

## Known Limitations (Phase 4)

- Workspace edits live in client component state (no database/localStorage persistence); refreshing clears unsaved edits, so export before closing.
- Conflict and bullet-splitting heuristics are finite English rules; complex prose deliverables may stay grouped as a single editable checklist line.
- Exact quote matching still verifies textual grounding only — not semantic accuracy.

## AI-Assistance Disclosure

Phase 4 brief synthesis, export formatters, UI components, print stylesheet, tests, and documentation were developed with Google Antigravity acting as an AI coding pair programmer under Team ScopeSignal's specifications, review, and verification.
