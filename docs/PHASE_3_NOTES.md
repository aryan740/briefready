# Phase 3 Engineering Notes

**BriefReady — Team ScopeSignal (CodeAtScale Hackathon)**

## Live Gemini Model Verification

During initial live verification against Google's Gemini API, `gemini-2.5-flash` returned `404 NOT_FOUND` stating it is no longer available to new users and recommending `gemini-3.5-flash-lite`. The default model was updated to `gemini-3.5-flash-lite` (commit `5f2c5b2`), and all three fictional requests (`vague`, `detailed`, `contradictory`) succeeded with `200 OK`, schema-valid JSON, and zero offset errors.

## Independent Evidence Gate (`shared/evidenceGate.ts`)

Runs deterministically after AI extraction — completely separate from Gemini:

1. **Deduplication** — drops duplicate `(category, status, title)` candidates (`duplicate_claim`).
2. **Missing-item hygiene** — strips accidental quotes attached to `missing` items (`missingEvidenceStripped`) and guarantees `"To be confirmed"` appears in the statement.
3. **Verbatim quote & offset validation** — rejects `confirmed` and `unclear` items lacking an exact verbatim substring match (`missing_quote` or `quote_not_found_verbatim`), and attaches exact `[start, end)` character offsets.
4. **Negation checks** — detects explicit negation/exclusion phrasing (`do not`, `don't`, `without`, `out of scope`, `exclude`, `no <feature>`, `never`, `deferred`, etc.) omitted from the requirement title/statement. Flags `negation_risk` and downgrades `confirmed → unclear`.
5. **Ambiguity detection** — calibrated by category to avoid false downgrades:
   - Timing qualifiers (`ASAP`, `soon`, `ideally`, `flexible`) downgrade `confirmed → unclear` on `deadline` items while surfacing `info` notes elsewhere.
   - Commercial qualifiers (`rough`, `estimate`, `ballpark`) downgrade on `deadline`, `budget`, and `acceptance_criteria`.
   - Scope hedges (`maybe`, `possibly`, `probably`, `might`, `undecided`, `if time allows`, `explore`) downgrade across all categories.
6. **Conflict detection** — scans verbatim source sentences (and intra-sentence contrast clauses around `though`, `although`, `but`, `however`, `whereas`, `while`) for:
   - Scope inclusion vs exclusion (mobile/iOS/Android app, payments, SMS, insurance, blog/CMS, medical records, SSO)
   - Timeline contradictions (urgent/fixed event vs flexible/deferred launch)
   - Budget/commercial model conflicts (divergent amounts >1.6× apart, or fixed price vs hourly/retainer)
   - Timezone contradictions (single-timezone scheduling vs local/multi-timezone display)
   - Links overlapping requirements via `conflictIds`; high-severity conflicts downgrade `confirmed → unclear`.
7. **Prompt-injection signals** — flags instruction-override, forced-confirmation, role-hijack, and secret-exfiltration phrasing inside `verificationReport.promptInjectionSignals`.
8. **Semantic accuracy disclaimer** — included in every API response and displayed prominently in the Verification Report tab.

## Known Limitations (Phase 3)

- Exact quote matching verifies textual grounding and character offsets — **not** semantic accuracy.
- Conflict and negation rules are English keyword/pattern heuristics; subtle domain-specific contradictions may still require human review.
- Editable briefs, deliverables checklists, prioritised clarification Q&A, readiness indicator, and Markdown/text export are not yet implemented (planned for Phase 4).
- Automated Vitest tests use injected mock model responses; live Gemini verification was run separately against `gemini-3.5-flash-lite` using `.env`.

## AI-Assistance Disclosure

Phase 3 Evidence Gate logic, conflict/negation heuristics, source-highlighting UI, tests, and documentation were developed with Google Antigravity acting as an AI coding pair programmer under Team ScopeSignal's review and live API verification.
