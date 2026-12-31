import { useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import type { ScopeReadiness } from '@shared/readiness';

export function ReadinessStrip({ readiness }: { readiness: ScopeReadiness }) {
  const [expanded, setExpanded] = useState(false);

  const badgeTone =
    readiness.status === 'ready'
      ? 'border-teal/35 bg-teal-tint text-teal-deep'
      : readiness.status === 'needs_clarification'
        ? 'border-[#D97706]/35 bg-[#FEF5E7] text-amber-ink'
        : 'border-[#9B2219]/30 bg-[#FCECEB] text-rose-ink';

  const fillPct =
    readiness.applicableSections > 0
      ? Math.round((readiness.resolvedSections / readiness.applicableSections) * 100)
      : 0;

  return (
    <section
      aria-label="Scope readiness assessment"
      className="rounded-lg border border-rule-strong bg-paper"
    >
      <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeTone}`}
          >
            {readiness.label}
          </span>

          <div className="flex items-center gap-2.5">
            <div
              className="h-2 w-24 overflow-hidden rounded-full bg-ivory-muted"
              role="img"
              aria-label={`${readiness.resolvedSections} of ${readiness.applicableSections} applicable sections resolved`}
            >
              <div
                className={`h-full transition-all duration-300 ${
                  readiness.status === 'ready'
                    ? 'bg-teal'
                    : readiness.status === 'needs_clarification'
                      ? 'bg-[#D97706]'
                      : 'bg-[#9B2219]'
                }`}
                style={{ width: `${fillPct}%` }}
              />
            </div>
            <span className="font-mono text-[12px] font-medium tabular-nums text-navy">
              {readiness.resolvedSections}/{readiness.applicableSections} sections
              {readiness.nonApplicableSections > 0 ? (
                <span className="text-slate-ink font-normal">
                  {' '}({readiness.nonApplicableSections} N/A)
                </span>
              ) : null}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-ink">
            <span>
              <strong className="text-navy">{readiness.criticalUnresolvedLabels.length}</strong> critical open
            </span>
            <span>
              <strong className={readiness.unresolvedConflicts > 0 ? 'text-rose-ink' : 'text-navy'}>
                {readiness.unresolvedConflicts}
              </strong>{' '}
              conflict{readiness.unresolvedConflicts === 1 ? '' : 's'}
            </span>
            <span>
              <strong className="text-navy">{readiness.openQuestions}</strong>/{readiness.totalQuestions} questions open
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-controls="readiness-explanation-panel"
          className="inline-flex items-center gap-1 self-start rounded px-2 py-1 text-xs font-medium text-teal-deep transition-colors hover:bg-ivory-muted sm:self-auto cursor-pointer"
        >
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          <span>How assessed</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded ? (
        <div
          id="readiness-explanation-panel"
          className="border-t border-rule bg-ivory/65 px-4 py-3.5 text-[12.5px] leading-relaxed text-slate-ink sm:px-5 space-y-2"
        >
          <p className="text-navy">{readiness.explanation}</p>

          <p className="font-mono text-[11px] text-slate-ink">
            Critical sections resolved: {readiness.criticalResolved}/{readiness.criticalApplicable}
            {' · '}Post-intake clarifications applied: {readiness.clarificationsApplied}
          </p>

          {readiness.blockers.length > 0 ? (
            <ul className="list-disc space-y-0.5 pl-5 text-navy">
              {readiness.blockers.map((blocker) => (
                <li key={blocker}>{blocker}</li>
              ))}
            </ul>
          ) : (
            <p className="font-medium text-teal-deep">
              No unresolved critical blockers remain in the documented brief.
            </p>
          )}

          <p className="border-t border-rule/80 pt-2 text-[11.5px] text-slate-ink">
            {readiness.disclaimer}
          </p>
        </div>
      ) : null}
    </section>
  );
}
