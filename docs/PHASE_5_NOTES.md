# Phase 5 Engineering Notes

**BriefReady — Team ScopeSignal (CodeAtScale Hackathon)**

## 1. Transparent Scope Readiness (`shared/readiness.ts`)

- Replaces arbitrary weighted scoring with an auditable **resolved / applicable sections** ratio across the 8 structured brief sections.
- Sections genuinely unrelated to a request can be marked **N/A** (reversible) and excluded from the denominator.
- Tracks **critical unresolved decisions** (`Objective`, `Deliverables and features`, `Budget`, `Timeline`), **unresolved contradictions**, **remaining open questions**, and **post-intake clarifications applied**.
- Includes an explicit disclaimer in both the UI and exports: *Scope readiness reflects documented brief completeness only — it is not AI accuracy, legal approval, or a guarantee that a project is ready for development.*

## 2. Interactive Traceable Clarification Workflow (`shared/briefBuilder.ts`)

- Users record client replies directly under each clarification question while the original source quote stays visibly locked and immutable.
- `assessClientAnswer` flags empty, very short, or tentative/ambiguous replies (`maybe`, `TBD`, `not sure`, `roughly`, `around`, `ASAP`, `flexible`, `depends`, etc.) and keeps approval disabled until clarified so unresolved status is preserved.
- Users explicitly click **Approve & apply to brief** (with an editable approved statement field). Applied clarifications live inside `section.clarifications` — **never** inside `evidenceRefs` — and render with a distinct **`Client clarification`** badge in the Brief, print view, Markdown, and Plain Text exports.
- **Reopen & revert** removes the clarification entry from the linked brief section, restores its original verified or `"To be confirmed"` state, and recalculates readiness immediately.

## 3. Reliability & False-Positive Refinements

- **Conflict false-positive guards** (`shared/evidenceGate.ts`):
  - Optional post-launch retainers, maintenance pricing, or explicit alternatives (e.g., `"$9,000 fixed price, with an optional monthly retainer later for maintenance"`) are no longer falsely flagged as budget contradictions.
  - Phased delivery (`Phase 2`, `V2`, `subsequent phase`) and conditional/deferred ideas (`if budget allows`, `down the road`, `optional`) are no longer falsely flagged as hard scope or timeline contradictions.
  - Genuine contradictions (e.g., Harbor Roasters excluding a native app while asking to fit an iOS loyalty app into the *same* build, or Meridian Dental's single-EST vs local-timezone conflict) remain accurately flagged.
- **Bounded transient retry** (`server/gemini.ts`): retries once (`maxRetries = 1`, `600ms` delay) on transient `500/502/503/504`/network errors only. Never retries `400/401/403/404/429`, missing keys, or malformed JSON.
- **Visible retry action** (`RequestComposer.tsx`): offers a one-click **Retry analysis** button on retryable failures without ever simulating success.

## Known Limitations (Phase 5)

- Live Gemini output naturally shows minor run-to-run variability in requirement count and wording (mitigated by `temperature: 0.1` and verified deterministically by the Evidence Gate).
- Ambiguity detection on client replies uses finite English heuristics — a human reviewer remains responsible for approving final requirement wording.
- Workspace state remains ephemeral in memory (no database or browser persistence); export `.md`/`.txt`/PDF before closing.

## AI-Assistance Disclosure

Phase 5 readiness logic, clarification provenance workflow, conflict false-positive refinements, bounded retry logic, UI updates, tests, and documentation were developed with Google Antigravity acting as an AI coding pair programmer under Team ScopeSignal's specifications, review, and live verification.
