import {
  REQUIREMENT_CATEGORY_LABELS,
  type AnalyzeResponse,
  type RequirementStatus,
} from '@shared/schemas';

const STATUS_STYLE: Record<RequirementStatus, { label: string; className: string }> = {
  confirmed: {
    label: 'Confirmed',
    className: 'bg-teal-tint text-teal-deep border-teal/30',
  },
  unclear: {
    label: 'Unclear',
    className: 'bg-[#FEF5E7] text-amber-ink border-[#D97706]/35',
  },
  missing: {
    label: 'Missing',
    className: 'bg-[#FCECEB] text-rose-ink border-[#9B2219]/30',
  },
};

export function AnalysisPreview({ result }: { result: AnalyzeResponse }) {
  return (
    <section
      aria-labelledby="analysis-results-heading"
      className="mt-8 rounded-lg border border-rule-strong bg-paper"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule px-5 py-3.5">
        <div>
          <h2
            id="analysis-results-heading"
            className="text-xs font-semibold uppercase tracking-[0.12em] text-navy"
          >
            Extracted requirements
          </h2>
          <p className="mt-0.5 text-[12px] text-slate-ink">
            {result.projectSummary}
          </p>
        </div>
        <span className="font-mono text-[11px] text-slate-ink">
          {result.engine} · {result.model}
        </span>
      </div>

      <ul className="divide-y divide-rule">
        {result.requirements.map((item) => {
          const style = STATUS_STYLE[item.status];
          return (
            <li key={item.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${style.className}`}
                >
                  {style.label}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-ink">
                  {REQUIREMENT_CATEGORY_LABELS[item.category]}
                </span>
              </div>

              <h3 className="mt-1.5 text-[14.5px] font-semibold text-navy">
                {item.title}
              </h3>
              <p className="mt-0.5 text-[13.5px] leading-relaxed text-slate-ink">
                {item.statement}
              </p>

              {item.sourceQuote ? (
                <blockquote className="mt-2.5 border-l-2 border-teal bg-ivory/70 px-3 py-1.5 font-serif text-[13px] italic text-navy">
                  &ldquo;{item.sourceQuote}&rdquo;
                  <span className="ml-2 not-italic font-mono text-[10px] text-teal-deep">
                    [{item.quoteStart}–{item.quoteEnd}]
                  </span>
                </blockquote>
              ) : (
                <p className="mt-2 text-[12px] text-slate-ink italic">
                  No source quote — marked To be confirmed.
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="border-t border-rule bg-ivory/60 px-5 py-3 text-[12px] text-slate-ink space-y-1">
        <p className="font-mono text-[11px] text-navy">
          Basic quote check: {result.quoteValidation.acceptedCount} accepted ·{' '}
          {result.quoteValidation.rejectedCount} rejected ·{' '}
          {result.quoteValidation.missingEvidenceStripped} missing quotes stripped
        </p>
        <p>{result.quoteValidation.note}</p>
      </div>
    </section>
  );
}
