import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  LocateFixed,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  REQUIREMENT_CATEGORY_LABELS,
  type AnalyzeResponse,
  type RequirementStatus,
} from '@shared/schemas';
import { SourceViewer, type SourceHighlight } from './SourceViewer';
import { VerificationReportPanel } from './VerificationReportPanel';

type WorkbenchTab = 'requirements' | 'conflicts' | 'report';
type StatusFilter = 'all' | RequirementStatus | 'flagged';

interface AnalysisWorkbenchProps {
  result: AnalyzeResponse;
  onNewRequest: () => void;
}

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

export function AnalysisWorkbench({ result, onNewRequest }: AnalysisWorkbenchProps) {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('requirements');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [activeHighlight, setActiveHighlight] = useState<SourceHighlight | null>(null);
  const [focusedReqId, setFocusedReqId] = useState<string | null>(null);

  const report = result.verificationReport;

  const flaggedCount = useMemo(
    () => result.requirements.filter((r) => r.flags.length > 0).length,
    [result.requirements]
  );

  const filteredRequirements = useMemo(() => {
    return result.requirements.filter((req) => {
      if (statusFilter === 'all') return true;
      if (statusFilter === 'flagged') return req.flags.length > 0;
      return req.status === statusFilter;
    });
  }, [result.requirements, statusFilter]);

  const handleSelectFromSource = (requirementId: string) => {
    const req = result.requirements.find((r) => r.id === requirementId);
    if (!req) return;
    setActiveTab('requirements');
    setStatusFilter('all');
    setFocusedReqId(requirementId);
    if (req.quoteStart !== null && req.quoteEnd !== null) {
      setActiveHighlight({
        start: req.quoteStart,
        end: req.quoteEnd,
        label: req.title,
        tone:
          req.conflictIds.length > 0
            ? 'conflict'
            : req.status === 'unclear'
              ? 'unclear'
              : 'confirmed',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact review header */}
      <div className="flex flex-col gap-3 border-b border-rule pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onNewRequest}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-deep transition-colors hover:text-navy cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit request</span>
          </button>
          <h1 className="mt-2 font-serif text-[28px] font-medium leading-[1.16] tracking-[-0.015em] text-navy sm:text-[32px]">
            Verified requirement extraction
          </h1>
          <p className="mt-1.5 max-w-[70ch] text-[14px] leading-relaxed text-slate-ink">
            {result.projectSummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 shrink-0 font-mono text-[11px] text-slate-ink">
          <span className="text-teal-deep font-medium">{report.confirmedCount} confirmed</span>
          <span className="text-amber-ink font-medium">{report.unclearCount} unclear</span>
          <span className="text-rose-ink font-medium">{report.missingCount} missing</span>
          {report.conflictCount > 0 ? (
            <span className="text-rose-ink font-semibold">
              {report.conflictCount} conflict{report.conflictCount === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>
      </div>

      {/* Responsive split workbench: Source left, Findings/Conflicts/Report right */}
      <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.88fr)_minmax(0,1.25fr)] lg:items-start lg:gap-8">
        <div className="order-2 lg:order-1">
          <SourceViewer
            sourceText={result.sourceText}
            requirements={result.requirements}
            conflicts={result.conflicts}
            activeHighlight={activeHighlight}
            onSelectRequirement={handleSelectFromSource}
          />
        </div>

        <section className="order-1 lg:order-2 min-w-0" aria-label="Verification results">
          {/* Underline tab bar */}
          <nav
            role="tablist"
            aria-label="Analysis views"
            className="mb-4 flex overflow-x-auto border-b border-rule"
          >
            {(
              [
                {
                  key: 'requirements',
                  label: 'Requirements',
                  count: result.requirements.length,
                },
                {
                  key: 'conflicts',
                  label: 'Conflicts',
                  count: result.conflicts.length,
                },
                {
                  key: 'report',
                  label: 'Verification Report',
                },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                    selected ? 'text-navy' : 'text-slate-ink hover:text-navy'
                  }`}
                >
                  {tab.key === 'report' ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  ) : null}
                  {tab.key === 'report' ? (
                    <>
                      <span className="sm:hidden">Report</span>
                      <span className="hidden sm:inline">Verification Report</span>
                    </>
                  ) : (
                    <span>{tab.label}</span>
                  )}
                  {'count' in tab ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                        selected
                          ? 'bg-navy text-lime'
                          : tab.key === 'conflicts' && tab.count > 0
                            ? 'bg-[#FCECEB] text-rose-ink'
                            : 'bg-ivory-muted text-slate-ink'
                      }`}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                  {selected ? (
                    <span
                      className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-teal"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Tab panel */}
          <div role="tabpanel">
            {activeTab === 'requirements' ? (
              <div className="space-y-4">
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label="Filter requirements by status"
                >
                  {(
                    [
                      { key: 'all', label: `All (${result.requirements.length})` },
                      { key: 'confirmed', label: `Confirmed (${report.confirmedCount})` },
                      { key: 'unclear', label: `Unclear (${report.unclearCount})` },
                      { key: 'missing', label: `Missing (${report.missingCount})` },
                      ...(flaggedCount > 0
                        ? [{ key: 'flagged' as const, label: `Flagged (${flaggedCount})` }]
                        : []),
                    ] as const
                  ).map((filter) => (
                    <button
                      key={filter.key}
                      type="button"
                      aria-pressed={statusFilter === filter.key}
                      onClick={() => setStatusFilter(filter.key)}
                      className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                        statusFilter === filter.key
                          ? 'border-navy bg-navy text-lime'
                          : 'border-rule bg-paper text-slate-ink hover:border-rule-strong hover:text-navy'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>

                {filteredRequirements.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-rule-strong bg-paper px-5 py-8 text-center text-[13px] text-slate-ink">
                    No requirements match this filter.
                  </p>
                ) : (
                  <ul className="divide-y divide-rule rounded-lg border border-rule-strong bg-paper">
                    {filteredRequirements.map((req) => {
                      const style = STATUS_STYLE[req.status];
                      const isFocused = focusedReqId === req.id;

                      return (
                        <li
                          key={req.id}
                          className={`px-5 py-4 transition-colors ${
                            isFocused ? 'bg-ivory-muted/70' : ''
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${style.className}`}
                            >
                              {style.label}
                            </span>
                            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-ink">
                              {REQUIREMENT_CATEGORY_LABELS[req.category]}
                            </span>
                            {req.conflictIds.length > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#9B2219]/30 bg-[#FCECEB] px-2 py-0.5 text-[10.5px] font-medium text-rose-ink">
                                <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                                Conflict
                              </span>
                            ) : null}
                            {req.originalStatus !== req.status ? (
                              <span className="font-mono text-[10px] text-amber-ink">
                                (model claimed {req.originalStatus})
                              </span>
                            ) : null}
                          </div>

                          <h3 className="mt-1.5 text-[15px] font-semibold text-navy">
                            {req.title}
                          </h3>
                          <p className="mt-0.5 text-[13.5px] leading-relaxed text-slate-ink">
                            {req.statement}
                          </p>

                          {req.flags.length > 0 ? (
                            <ul className="mt-2.5 space-y-1">
                              {req.flags.map((flag, idx) => (
                                <li
                                  key={`${flag.type}-${idx}`}
                                  className={`flex items-start gap-1.5 rounded px-2.5 py-1.5 text-[12px] ${
                                    flag.severity === 'warning'
                                      ? 'bg-[#FEF5E7] text-amber-ink'
                                      : 'bg-ivory text-slate-ink'
                                  }`}
                                >
                                  <AlertTriangle
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {flag.message}
                                    {flag.matchedTerms && flag.matchedTerms.length > 0 ? (
                                      <span className="ml-1 font-mono text-[11px]">
                                        [{flag.matchedTerms.join(', ')}]
                                      </span>
                                    ) : null}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : null}

                          {req.sourceQuote && req.quoteStart !== null && req.quoteEnd !== null ? (
                            <button
                              type="button"
                              onClick={() => {
                                setFocusedReqId(req.id);
                                setActiveHighlight({
                                  start: req.quoteStart!,
                                  end: req.quoteEnd!,
                                  label: req.title,
                                  tone:
                                    req.conflictIds.length > 0
                                      ? 'conflict'
                                      : req.status === 'unclear'
                                        ? 'unclear'
                                        : 'confirmed',
                                });
                              }}
                              className="mt-3 flex w-full items-start justify-between gap-3 border-l-2 border-teal bg-ivory/75 px-3 py-2 text-left transition-colors hover:bg-lime/25 cursor-pointer"
                            >
                              <span className="font-serif text-[13px] italic leading-relaxed text-navy">
                                &ldquo;{req.sourceQuote}&rdquo;
                              </span>
                              <span className="inline-flex shrink-0 items-center gap-1 pt-0.5 font-mono text-[10px] text-teal-deep">
                                <LocateFixed className="h-3 w-3" aria-hidden="true" />
                                [{req.quoteStart}–{req.quoteEnd}]
                              </span>
                            </button>
                          ) : (
                            <p className="mt-2.5 text-[12px] italic text-slate-ink">
                              No source quote — marked To be confirmed.
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : activeTab === 'conflicts' ? (
              result.conflicts.length === 0 ? (
                <div className="rounded-lg border border-rule-strong bg-paper px-5 py-8 text-center">
                  <p className="text-[14px] font-medium text-navy">
                    No deterministic conflicts detected.
                  </p>
                  <p className="mt-1 text-[12.5px] text-slate-ink">
                    Rule-based checks scan for common scope, timeline, budget, and timezone contradictions. Always review subtle wording manually.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {result.conflicts.map((conflict) => (
                    <li
                      key={conflict.id}
                      className="rounded-lg border border-[#9B2219]/35 bg-paper p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-rose-ink">
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          {conflict.severity} · {conflict.type} conflict
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveHighlight({
                              start: conflict.startA,
                              end: conflict.endA,
                              secondaryStart: conflict.startB,
                              secondaryEnd: conflict.endB,
                              label: `${conflict.type} conflict`,
                              tone: 'conflict',
                            })
                          }
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-rose-ink hover:underline cursor-pointer"
                        >
                          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                          Highlight both quotes
                        </button>
                      </div>

                      <p className="mt-2 text-[14px] font-medium text-navy">
                        {conflict.summary}
                      </p>

                      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                        <blockquote className="border-l-2 border-rose-ink bg-ivory/75 px-3 py-2 font-serif text-[13px] italic text-navy">
                          &ldquo;{conflict.quoteA}&rdquo;
                          <span className="mt-1 block not-italic font-mono text-[10px] text-slate-ink">
                            [{conflict.startA}–{conflict.endA}]
                          </span>
                        </blockquote>
                        <blockquote className="border-l-2 border-rose-ink bg-ivory/75 px-3 py-2 font-serif text-[13px] italic text-navy">
                          &ldquo;{conflict.quoteB}&rdquo;
                          <span className="mt-1 block not-italic font-mono text-[10px] text-slate-ink">
                            [{conflict.startB}–{conflict.endB}]
                          </span>
                        </blockquote>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <VerificationReportPanel
                report={report}
                rejectedRequirements={result.rejectedRequirements}
                engine={result.engine}
                model={result.model}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
