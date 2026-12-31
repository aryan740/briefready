import type { WorkspaceDraft } from '@shared/briefBuilder';
import type { AnalyzeResponse } from '@shared/schemas';

/**
 * Print-only structured brief layout shown exclusively via @media print.
 * Ensures Save-as-PDF includes all 8 sections, checklist, exclusions, questions,
 * provenance markers, and the semantic-accuracy disclaimer.
 */
export function PrintBrief({
  analysis,
  draft,
}: {
  analysis: AnalyzeResponse;
  draft: WorkspaceDraft;
}) {
  const r = analysis.verificationReport;

  return (
    <div className="hidden print:block print:text-[#101C2C] print:p-2">
      <h1 className="font-serif text-2xl font-semibold">BriefReady Project Brief</h1>
      <p className="mt-1 text-xs text-[#475569]">
        Engine: {analysis.engine} ({analysis.model}) · Verified: {r.confirmedCount} confirmed,{' '}
        {r.unclearCount} unclear, {r.missingCount} missing, {r.conflictCount} conflict(s),{' '}
        {r.rejectedCount} rejected
      </p>

      <hr className="my-4 border-[#DBD5C6]" />

      <div className="space-y-4">
        {draft.briefSections.map((s) => (
          <section key={s.key} className="break-inside-avoid">
            <h2 className="text-xs font-bold uppercase tracking-wider">
              {s.label} — {s.status === 'confirmed' ? 'Confirmed' : 'To be confirmed'}
              {s.provenance === 'user_edited' ? ' [Manually edited]' : ''}
            </h2>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{s.value}</p>
            {s.evidenceRefs.map((ref, i) => (
              <p key={i} className="mt-1 font-serif text-xs italic text-[#475569]">
                Source [{ref.start}–{ref.end}]: &ldquo;{ref.quote}&rdquo;
              </p>
            ))}
          </section>
        ))}
      </div>

      <hr className="my-4 border-[#DBD5C6]" />

      <section className="break-inside-avoid">
        <h2 className="text-xs font-bold uppercase tracking-wider">Deliverables Checklist</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {draft.checklist.map((item) => (
            <li key={item.id}>
              {item.checked ? '[x]' : '[ ]'} {item.title}
              {item.provenance === 'user_edited' ? ' [Manually edited]' : ''}
              {item.provenance === 'user_added' ? ' [Added manually — not from client request]' : ''}
            </li>
          ))}
        </ul>
      </section>

      {draft.excludedItems.length > 0 ? (
        <section className="mt-4 break-inside-avoid">
          <h2 className="text-xs font-bold uppercase tracking-wider">
            Explicitly Excluded (Out of Scope)
          </h2>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {draft.excludedItems.map((excl) => (
              <li key={excl.id}>
                {excl.title} [{excl.evidence.start}–{excl.evidence.end}]
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {draft.questions.length > 0 ? (
        <section className="mt-4">
          <h2 className="text-xs font-bold uppercase tracking-wider">
            Client Clarification Questions
          </h2>
          <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
            {draft.questions.map((q) => (
              <li key={q.id} className="break-inside-avoid">
                <strong>[{q.priority.toUpperCase()}]</strong> {q.question}
                {q.provenance === 'user_edited' ? ' [Manually edited]' : ''}
                {q.provenance === 'user_added' ? ' [Added manually]' : ''}
                {q.evidence ? (
                  <div className="font-serif text-xs italic text-[#475569]">
                    Source [{q.evidence.start}–{q.evidence.end}]: &ldquo;{q.evidence.quote}&rdquo;
                  </div>
                ) : null}
                {q.clientAnswer.trim() ? (
                  <div className="text-xs">Client reply: {q.clientAnswer.trim()}</div>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <p className="mt-6 border-t border-[#DBD5C6] pt-3 text-[11px] text-[#475569]">
        {r.semanticAccuracyDisclaimer} — Prepared with BriefReady by Team ScopeSignal.
      </p>
    </div>
  );
}
