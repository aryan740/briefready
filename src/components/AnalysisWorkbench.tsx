import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  FileText,
  LocateFixed,
  Printer,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  applyClarificationApproval,
  assessClientAnswer,
  buildVerifiedSummary,
  buildWorkspaceDraft,
  reopenClarification,
  toggleSectionNonApplicable,
  type BriefSectionKey,
  type QuestionPriority,
  type WorkspaceDraft,
} from '@shared/briefBuilder';
import { assessScopeReadiness } from '@shared/readiness';
import {
  formatBriefMarkdown,
  formatBriefPlainText,
  formatChecklistText,
  formatQuestionsText,
} from '@shared/export';
import {
  REQUIREMENT_CATEGORY_LABELS,
  type AnalyzeResponse,
  type RequirementStatus,
} from '@shared/schemas';
import { copyToClipboard, downloadTextFile } from '../lib/requestValidation';
import { BriefTab } from './BriefTab';
import { ChecklistTab } from './ChecklistTab';
import { PrintBrief } from './PrintBrief';
import { QuestionsTab } from './QuestionsTab';
import { ReadinessStrip } from './ReadinessStrip';
import { SourceViewer, type SourceHighlight } from './SourceViewer';
import { VerificationReportPanel } from './VerificationReportPanel';

type WorkbenchTab =
  | 'brief'
  | 'findings'
  | 'checklist'
  | 'questions'
  | 'conflicts'
  | 'report';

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
  const [draft, setDraft] = useState<WorkspaceDraft>(() => buildWorkspaceDraft(result));
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('brief');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [activeHighlight, setActiveHighlight] = useState<SourceHighlight | null>(null);
  const [focusedReqId, setFocusedReqId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraft(buildWorkspaceDraft(result));
  }, [result]);

  useEffect(() => {
    if (!exportOpen) return;
    function onOutside(event: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setExportOpen(false);
    }
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [exportOpen]);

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

  const openQuestionsCount = draft.questions.filter((q) => !q.resolved).length;
  const readiness = useMemo(
    () => assessScopeReadiness(draft, result.conflicts),
    [draft, result.conflicts]
  );
  const verifiedSummary = useMemo(
    () => buildVerifiedSummary(result.requirements),
    [result.requirements]
  );

  const triggerCopy = async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (!ok) return;
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 2000);
  };

  // Editing handlers — preserve original source quotes & avoid wiping unrelated user edits
  const handleUpdateBriefSection = (key: BriefSectionKey, value: string) => {
    setDraft((prev) => ({
      ...prev,
      briefSections: prev.briefSections.map((section) => {
        if (section.key !== key) return section;
        return {
          ...section,
          value,
          provenance:
            value === section.originalValue ? section.originalProvenance : 'user_edited',
        };
      }),
    }));
  };

  const handleRevertBriefSection = (key: BriefSectionKey) => {
    setDraft((prev) => ({
      ...prev,
      briefSections: prev.briefSections.map((section) =>
        section.key === key
          ? {
              ...section,
              value: section.originalValue,
              status: section.originalStatus,
              provenance: section.originalProvenance,
            }
          : section
      ),
    }));
  };

  const handleToggleChecklist = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    }));
  };

  const handleUpdateChecklist = (id: string, title: string) => {
    setDraft((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) => {
        if (item.id !== id) return item;
        if (item.provenance === 'user_added') {
          return { ...item, title };
        }
        return {
          ...item,
          title,
          provenance: title === item.originalTitle ? 'source_confirmed' : 'user_edited',
        };
      }),
    }));
  };

  const handleRevertChecklist = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) =>
        item.id === id
          ? { ...item, title: item.originalTitle, provenance: 'source_confirmed' }
          : item
      ),
    }));
  };

  const handleAddChecklist = (title: string) => {
    setDraft((prev) => ({
      ...prev,
      checklist: [
        ...prev.checklist,
        {
          id: `manual-chk-${Date.now()}`,
          title,
          originalTitle: title,
          checked: false,
          provenance: 'user_added',
          evidence: null,
        },
      ],
    }));
  };

  const handleRemoveChecklist = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      checklist: prev.checklist.filter((item) => item.id !== id),
    }));
  };

  const handleUpdateQuestion = (id: string, text: string) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => {
        if (q.id !== id) return q;
        if (q.provenance === 'user_added') {
          return { ...q, question: text };
        }
        return {
          ...q,
          question: text,
          provenance: text === q.originalQuestion ? 'source_derived' : 'user_edited',
        };
      }),
    }));
  };

  const handleRevertQuestion = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === id
          ? { ...q, question: q.originalQuestion, provenance: 'source_derived' }
          : q
      ),
    }));
  };

  const handleToggleNonApplicable = (key: BriefSectionKey) => {
    setDraft((prev) => toggleSectionNonApplicable(prev, key));
  };

  const handleUpdateAnswer = (id: string, answer: string) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => {
        if (q.id !== id) return q;
        const quality = assessClientAnswer(answer);
        return {
          ...q,
          clientAnswer: answer,
          approvedStatement:
            q.approvedStatement && q.approvedStatement !== q.clientAnswer
              ? q.approvedStatement
              : answer,
          clarificationStatus: quality.isEmpty
            ? 'open'
            : quality.isAmbiguous
              ? 'needs_followup'
              : 'answer_recorded',
        };
      }),
    }));
  };

  const handleUpdateApprovedStatement = (id: string, statement: string) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === id ? { ...q, approvedStatement: statement } : q
      ),
    }));
  };

  const handleApproveClarification = (id: string) => {
    setDraft((prev) => applyClarificationApproval(prev, id));
  };

  const handleMarkNeedsFollowup = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === id
          ? { ...q, clarificationStatus: 'needs_followup', resolved: false }
          : q
      ),
    }));
  };

  const handleReopenClarification = (id: string) => {
    setDraft((prev) => reopenClarification(prev, id));
  };

  const handleAddQuestion = (
    priority: QuestionPriority,
    question: string,
    reason: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          id: `manual-q-${Date.now()}`,
          priority,
          category: 'constraints_exclusions',
          linkedSectionKey: 'exclusions',
          conflictId: null,
          question,
          originalQuestion: question,
          reason,
          evidence: null,
          secondaryEvidence: null,
          provenance: 'user_added',
          clarificationStatus: 'open',
          resolved: false,
          clientAnswer: '',
          approvedStatement: '',
        },
      ],
    }));
  };

  const handleSelectFromSource = (requirementId: string) => {
    const req = result.requirements.find((r) => r.id === requirementId);
    if (!req) return;
    setActiveTab('findings');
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

  const tabs: Array<{
    key: WorkbenchTab;
    label: string;
    shortLabel?: string;
    count?: number;
    warn?: boolean;
  }> = [
    { key: 'brief', label: 'Brief' },
    { key: 'findings', label: 'Findings', count: result.requirements.length },
    { key: 'checklist', label: 'Checklist', count: draft.checklist.length },
    { key: 'questions', label: 'Questions', count: openQuestionsCount },
    {
      key: 'conflicts',
      label: 'Conflicts',
      count: result.conflicts.length,
      warn: result.conflicts.length > 0,
    },
    { key: 'report', label: 'Verification Report', shortLabel: 'Report' },
  ];

  return (
    <>
      <div className="space-y-6 no-print">
        {/* Compact workbench header + Copy / Export actions */}
        <div className="flex flex-col gap-4 border-b border-rule pb-5 lg:flex-row lg:items-end lg:justify-between">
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
              Evidence-backed project brief
            </h1>
            <p
              data-testid="verified-summary"
              className="mt-1.5 max-w-[68ch] text-[14px] leading-relaxed text-slate-ink"
            >
              {verifiedSummary}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-ink">
              <span className="font-medium text-teal-deep">{report.confirmedCount} confirmed</span>
              <span className="font-medium text-amber-ink">{report.unclearCount} unclear</span>
              <span className="font-medium text-rose-ink">{report.missingCount} missing</span>
              {report.conflictCount > 0 ? (
                <span className="font-semibold text-rose-ink">
                  {report.conflictCount} detected · {readiness.unresolvedConflicts} unresolved
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => triggerCopy('brief-top', formatBriefMarkdown(result, draft))}
              className="inline-flex items-center gap-1.5 rounded border border-rule-strong bg-paper px-3 py-1.5 text-xs font-medium text-navy transition-colors hover:border-navy hover:bg-ivory-muted cursor-pointer"
            >
              {copiedKey === 'brief-top' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy brief</span>
                </>
              )}
            </button>

            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setExportOpen((prev) => !prev)}
                aria-expanded={exportOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 rounded bg-navy px-3.5 py-1.5 text-xs font-semibold text-lime transition-colors hover:bg-navy-ink cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              {exportOpen ? (
                <div
                  role="menu"
                  aria-label="Export options"
                  className="absolute right-0 top-full z-40 mt-2 w-60 rounded-lg border border-rule-strong bg-paper py-1.5 text-xs shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      downloadTextFile(
                        'briefready-brief.md',
                        formatBriefMarkdown(result, draft),
                        'text/markdown;charset=utf-8'
                      );
                      setExportOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-navy hover:bg-ivory-muted cursor-pointer"
                  >
                    <FileCode2 className="h-4 w-4 text-teal" aria-hidden="true" />
                    Download Markdown (.md)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      downloadTextFile(
                        'briefready-brief.txt',
                        formatBriefPlainText(result, draft),
                        'text/plain;charset=utf-8'
                      );
                      setExportOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-navy hover:bg-ivory-muted cursor-pointer"
                  >
                    <FileText className="h-4 w-4 text-slate-ink" aria-hidden="true" />
                    Download Plain Text (.txt)
                  </button>
                  <div className="my-1 border-t border-rule" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      triggerCopy(
                        'checklist-menu',
                        formatChecklistText(draft.checklist, draft.excludedItems)
                      );
                      setExportOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-navy hover:bg-ivory-muted cursor-pointer"
                  >
                    <Copy className="h-4 w-4 text-slate-ink" aria-hidden="true" />
                    Copy deliverables checklist
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      triggerCopy('questions-menu', formatQuestionsText(draft.questions));
                      setExportOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-navy hover:bg-ivory-muted cursor-pointer"
                  >
                    <Copy className="h-4 w-4 text-slate-ink" aria-hidden="true" />
                    Copy client questions
                  </button>
                  <div className="my-1 border-t border-rule" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportOpen(false);
                      window.print();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-navy hover:bg-ivory-muted cursor-pointer"
                  >
                    <Printer className="h-4 w-4 text-slate-ink" aria-hidden="true" />
                    Print / Save as PDF
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Transparent scope readiness indicator */}
        <ReadinessStrip readiness={readiness} />

        {/* Responsive split workbench */}
        <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.28fr)] lg:items-start lg:gap-8">
          <div className="order-2 lg:order-1">
            <SourceViewer
              sourceText={result.sourceText}
              requirements={result.requirements}
              conflicts={result.conflicts}
              activeHighlight={activeHighlight}
              onSelectRequirement={handleSelectFromSource}
            />
          </div>

          <section className="order-1 lg:order-2 min-w-0" aria-label="Brief workspace">
            {/* Scroll-safe 6-tab navigation bar */}
            <nav
              role="tablist"
              aria-label="Workspace sections"
              className="mb-4 flex flex-wrap gap-y-0.5 border-b border-rule sm:flex-nowrap sm:overflow-x-auto"
            >
              {tabs.map((tab) => {
                const selected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.key)}
                    className={`relative inline-flex shrink-0 items-center gap-1.5 px-2.5 py-2.5 text-[12.5px] font-semibold transition-colors cursor-pointer sm:px-3 sm:text-[13px] ${
                      selected ? 'text-navy' : 'text-slate-ink hover:text-navy'
                    }`}
                  >
                    {tab.key === 'report' ? (
                      <ShieldCheck className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                    ) : null}
                    {tab.shortLabel ? (
                      <>
                        <span className="xl:hidden">{tab.shortLabel}</span>
                        <span className="hidden xl:inline">{tab.label}</span>
                      </>
                    ) : (
                      <span>{tab.label}</span>
                    )}
                    {typeof tab.count === 'number' ? (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                          selected
                            ? 'bg-navy text-lime'
                            : tab.warn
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

            <div role="tabpanel">
              {activeTab === 'brief' ? (
                <BriefTab
                  sections={draft.briefSections}
                  onUpdateSection={handleUpdateBriefSection}
                  onRevertSection={handleRevertBriefSection}
                  onToggleNonApplicable={handleToggleNonApplicable}
                  onHighlight={setActiveHighlight}
                  onCopyBrief={() =>
                    triggerCopy('brief-tab', formatBriefMarkdown(result, draft))
                  }
                  isCopied={copiedKey === 'brief-tab'}
                />
              ) : activeTab === 'findings' ? (
                <div className="space-y-4">
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="group"
                    aria-label="Filter findings by status"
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
                      No findings match this filter.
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

                            {req.sourceQuote &&
                            req.quoteStart !== null &&
                            req.quoteEnd !== null ? (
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
              ) : activeTab === 'checklist' ? (
                <ChecklistTab
                  checklist={draft.checklist}
                  excludedItems={draft.excludedItems}
                  onToggleItem={handleToggleChecklist}
                  onUpdateItem={handleUpdateChecklist}
                  onRevertItem={handleRevertChecklist}
                  onAddItem={handleAddChecklist}
                  onRemoveItem={handleRemoveChecklist}
                  onHighlight={setActiveHighlight}
                  onCopyChecklist={() =>
                    triggerCopy(
                      'checklist-tab',
                      formatChecklistText(draft.checklist, draft.excludedItems)
                    )
                  }
                  isCopied={copiedKey === 'checklist-tab'}
                />
              ) : activeTab === 'questions' ? (
                <QuestionsTab
                  questions={draft.questions}
                  briefSections={draft.briefSections}
                  onUpdateQuestion={handleUpdateQuestion}
                  onRevertQuestion={handleRevertQuestion}
                  onUpdateAnswer={handleUpdateAnswer}
                  onUpdateApprovedStatement={handleUpdateApprovedStatement}
                  onApproveClarification={handleApproveClarification}
                  onMarkNeedsFollowup={handleMarkNeedsFollowup}
                  onReopenClarification={handleReopenClarification}
                  onAddQuestion={handleAddQuestion}
                  onCopyAll={() =>
                    triggerCopy('questions-all', formatQuestionsText(draft.questions))
                  }
                  onCopyOne={(id, text) => triggerCopy(id, text)}
                  copiedKey={copiedKey}
                  onHighlight={setActiveHighlight}
                />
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
                  unverifiedAiSummary={result.projectSummary}
                />
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Dedicated print-only full brief (never clipped by tabs/scroll containers) */}
      <PrintBrief analysis={result} draft={draft} />
    </>
  );
}
