import { Info, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import {
  REQUIREMENT_CATEGORY_LABELS,
  type RejectedRequirement,
  type VerificationReport,
} from '@shared/schemas';

interface VerificationReportPanelProps {
  report: VerificationReport;
  rejectedRequirements: RejectedRequirement[];
  engine: 'gemini' | 'mock';
  model: string;
  unverifiedAiSummary?: string;
}

export function VerificationReportPanel({
  report,
  rejectedRequirements,
  engine,
  model,
  unverifiedAiSummary,
}: VerificationReportPanelProps) {
  const rows = [
    { label: 'Candidate requirements inspected', value: report.totalCandidates },
    { label: 'Accepted after Evidence Gate', value: report.acceptedCount, tone: 'text-navy' },
    { label: 'Confirmed (verbatim-grounded)', value: report.confirmedCount, tone: 'text-teal-deep' },
    { label: 'Unclear (hedged, flagged, or conflicting)', value: report.unclearCount, tone: 'text-amber-ink' },
    { label: 'Missing (marked To be confirmed)', value: report.missingCount, tone: 'text-rose-ink' },
    { label: 'Downgraded Confirmed → Unclear', value: report.downgradedCount, tone: report.downgradedCount > 0 ? 'text-amber-ink' : '' },
    { label: 'Rejected (missing, non-verbatim, duplicate)', value: report.rejectedCount, tone: report.rejectedCount > 0 ? 'text-rose-ink' : '' },
    { label: 'Missing-item quotes stripped', value: report.missingEvidenceStripped },
    { label: 'Negation risk flags', value: report.negationRiskCount },
    { label: 'Ambiguity term flags', value: report.ambiguityCount },
    { label: 'Conflicts detected in source', value: report.conflictCount, tone: report.conflictCount > 0 ? 'text-rose-ink' : '' },
  ];

  return (
    <div className="space-y-5">
      {/* Semantic accuracy honesty banner */}
      <div className="rounded-lg border border-teal/35 bg-teal-tint/65 p-4 text-[13px] leading-relaxed text-navy">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-deep" aria-hidden="true" />
          <div>
            <p className="font-semibold text-teal-deep">
              What the Evidence Gate proves — and does not
            </p>
            <p className="mt-1 text-slate-ink">{report.semanticAccuracyDisclaimer}</p>
          </div>
        </div>
      </div>

      {/* Verification ledger */}
      <section
        aria-labelledby="verification-ledger-heading"
        className="rounded-lg border border-rule-strong bg-paper"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" />
            <h2
              id="verification-ledger-heading"
              className="text-xs font-semibold uppercase tracking-[0.12em] text-navy"
            >
              Evidence Gate report
            </h2>
          </div>
          <span className="font-mono text-[11px] text-slate-ink">
            {engine} · {model}
          </span>
        </div>

        <dl className="divide-y divide-rule">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-4 px-5 py-2.5 text-[13px]"
            >
              <dt className="text-slate-ink">{row.label}</dt>
              <dd
                className={`font-mono font-semibold tabular-nums ${row.tone ?? 'text-navy'}`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Prompt-injection signals */}
      {report.promptInjectionSignals.length > 0 ? (
        <section
          aria-label="Prompt-injection signals"
          className="rounded-lg border border-[#9B2219]/35 bg-[#FCECEB] p-4"
        >
          <div className="flex items-center gap-2 text-[13px] font-semibold text-rose-ink">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Prompt-injection phrasing flagged in source text</span>
          </div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-ink">
            The pasted text contained instruction-like phrases. It was isolated inside nonce XML tags and treated purely as untrusted data.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[12.5px] text-navy">
            {report.promptInjectionSignals.map((signal) => (
              <li key={signal}>{signal}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Rejected candidates */}
      <section
        aria-labelledby="rejected-candidates-heading"
        className="rounded-lg border border-rule-strong bg-paper"
      >
        <div className="flex items-center gap-2 border-b border-rule px-5 py-3">
          <XCircle className="h-4 w-4 text-slate-ink" aria-hidden="true" />
          <h3
            id="rejected-candidates-heading"
            className="text-xs font-semibold uppercase tracking-[0.12em] text-navy"
          >
            Rejected candidates ({rejectedRequirements.length})
          </h3>
        </div>

        {rejectedRequirements.length === 0 ? (
          <p className="px-5 py-4 text-[13px] text-slate-ink">
            All Confirmed and Unclear candidate findings carried exact verbatim substrings from the original client request.
          </p>
        ) : (
          <ul className="divide-y divide-rule">
            {rejectedRequirements.map((item, idx) => (
              <li key={`${item.title}-${idx}`} className="px-5 py-3.5 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-navy">{item.title}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-ink">
                    {REQUIREMENT_CATEGORY_LABELS[item.category]} · claimed {item.claimedStatus}
                  </span>
                </div>
                <p className="mt-1 text-[12.5px] text-rose-ink">{item.detail}</p>
                {item.attemptedQuote ? (
                  <p className="mt-1 font-serif text-[12.5px] italic text-slate-ink">
                    Attempted quote: &ldquo;{item.attemptedQuote}&rdquo;
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Unverified raw model summary — kept strictly isolated for audit transparency */}
      {unverifiedAiSummary && unverifiedAiSummary.trim().length > 0 ? (
        <details className="rounded-lg border border-dashed border-rule-strong bg-ivory/70 px-5 py-3 text-[12.5px] text-slate-ink">
          <summary className="cursor-pointer font-medium text-navy">
            Unverified AI-generated context (not quote-verified)
          </summary>
          <p className="mt-2 leading-relaxed">
            This raw one-line summary came directly from the model and did{' '}
            <strong>not</strong> pass through the Evidence Gate. Treat it only as unverified context, never as confirmed fact.
          </p>
          <p className="mt-1.5 border-l-2 border-rule-strong pl-3 font-serif italic text-navy">
            &ldquo;{unverifiedAiSummary.trim()}&rdquo;
          </p>
        </details>
      ) : null}
    </div>
  );
}
