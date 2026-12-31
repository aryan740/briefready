import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  LocateFixed,
  PencilLine,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  assessClientAnswer,
  type BriefSection,
  type ClarificationQuestion,
  type QuestionPriority,
} from '@shared/briefBuilder';
import { REQUIREMENT_CATEGORY_LABELS } from '@shared/schemas';
import { formatSingleQuestionText } from '@shared/export';
import type { SourceHighlight } from './SourceViewer';

interface QuestionsTabProps {
  questions: ClarificationQuestion[];
  briefSections: BriefSection[];
  onUpdateQuestion: (id: string, text: string) => void;
  onRevertQuestion: (id: string) => void;
  onUpdateAnswer: (id: string, answer: string) => void;
  onUpdateApprovedStatement: (id: string, statement: string) => void;
  onApproveClarification: (id: string) => void;
  onMarkNeedsFollowup: (id: string) => void;
  onReopenClarification: (id: string) => void;
  onAddQuestion: (priority: QuestionPriority, question: string, reason: string) => void;
  onCopyAll: () => void;
  onCopyOne: (id: string, text: string) => void;
  copiedKey: string | null;
  onHighlight: (highlight: SourceHighlight) => void;
}

const PRIORITY_STYLE: Record<QuestionPriority, string> = {
  high: 'bg-navy text-lime border-navy',
  medium: 'bg-[#FEF5E7] text-amber-ink border-[#D97706]/35',
  low: 'bg-ivory-muted text-slate-ink border-rule-strong',
};

export function QuestionsTab({
  questions,
  briefSections,
  onUpdateQuestion,
  onRevertQuestion,
  onUpdateAnswer,
  onUpdateApprovedStatement,
  onApproveClarification,
  onMarkNeedsFollowup,
  onReopenClarification,
  onAddQuestion,
  onCopyAll,
  onCopyOne,
  copiedKey,
  onHighlight,
}: QuestionsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newPriority, setNewPriority] = useState<QuestionPriority>('medium');
  const [newText, setNewText] = useState('');
  const [newReason, setNewReason] = useState('');

  const resolvedCount = questions.filter((q) => q.resolved).length;
  const sectionLabelMap = new Map(briefSections.map((s) => [s.key, s.label]));

  const handleAdd = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newText.trim()) return;
    onAddQuestion(
      newPriority,
      newText.trim(),
      newReason.trim() || 'Added manually during brief review.'
    );
    setNewText('');
    setNewReason('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rule-strong bg-paper px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy">
            Client Clarification Workflow
          </p>
          <p className="mt-0.5 text-[12px] text-slate-ink">
            Record client replies separately from original quotes, then explicitly approve updates into the Brief ·{' '}
            <span className="font-mono tabular-nums">{resolvedCount}/{questions.length}</span> approved
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdd((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded border border-rule-strong bg-ivory px-2.5 py-1.5 text-xs font-medium text-navy hover:bg-ivory-muted cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
          <button
            type="button"
            onClick={onCopyAll}
            className="inline-flex items-center gap-1.5 rounded bg-navy px-3 py-1.5 text-xs font-semibold text-lime transition-colors hover:bg-navy-ink cursor-pointer"
          >
            {copiedKey === 'questions-all' ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied all</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy all</span>
              </>
            )}
          </button>
        </div>
      </div>

      {showAdd ? (
        <form
          onSubmit={handleAdd}
          className="space-y-2.5 rounded-lg border border-navy/25 bg-paper p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={newPriority}
              onChange={(event) => setNewPriority(event.target.value as QuestionPriority)}
              aria-label="New question priority"
              className="rounded border border-rule-strong bg-ivory px-2.5 py-1.5 text-xs text-navy"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <input
              type="text"
              required
              value={newText}
              onChange={(event) => setNewText(event.target.value)}
              placeholder="Write a neutral, actionable question for the client…"
              className="min-w-[200px] flex-1 rounded border border-rule-strong bg-white px-3 py-1.5 text-[13.5px] text-navy focus:border-teal focus:outline-none"
            />
          </div>
          <input
            type="text"
            value={newReason}
            onChange={(event) => setNewReason(event.target.value)}
            placeholder="Why this matters (optional)"
            className="w-full rounded border border-rule-strong bg-white px-3 py-1.5 text-[12.5px] text-navy focus:border-teal focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded px-3 py-1 text-xs font-medium text-slate-ink hover:bg-ivory-muted cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-teal px-3 py-1 text-xs font-semibold text-white hover:bg-teal-deep cursor-pointer"
            >
              Add question
            </button>
          </div>
        </form>
      ) : null}

      {questions.length === 0 ? (
        <div className="rounded-lg border border-rule-strong bg-paper px-5 py-8 text-center">
          <p className="text-[14px] font-medium text-navy">
            No open clarification questions generated.
          </p>
          <p className="mt-1 text-[12.5px] text-slate-ink">
            Add a custom question above if you want to confirm extra details before starting.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {questions.map((q, idx) => {
            const isEditing = editingId === q.id;
            const isEdited = q.provenance === 'user_edited';
            const isManual = q.provenance === 'user_added';
            const isApproved = q.clarificationStatus === 'approved';
            const isFollowup = q.clarificationStatus === 'needs_followup';
            const quality = assessClientAnswer(q.clientAnswer);
            const targetSectionLabel =
              sectionLabelMap.get(q.linkedSectionKey) ?? q.linkedSectionKey;

            return (
              <li
                key={q.id}
                className={`rounded-lg border p-4 transition-colors ${
                  isApproved
                    ? 'border-teal/40 bg-teal-tint/35'
                    : isFollowup
                      ? 'border-[#D97706]/45 bg-[#FEF5E7]/45'
                      : 'border-rule-strong bg-paper'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-semibold text-slate-ink">
                      Q{idx + 1}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide ${PRIORITY_STYLE[q.priority]}`}
                    >
                      {q.priority}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-ink">
                      {REQUIREMENT_CATEGORY_LABELS[q.category]}
                    </span>
                    {isApproved ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-teal/35 bg-teal px-2 py-0.5 text-[10.5px] font-medium text-white">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Applied to {targetSectionLabel}
                      </span>
                    ) : isFollowup ? (
                      <span className="inline-flex items-center rounded-full border border-[#D97706]/40 bg-[#FEF5E7] px-2 py-0.5 text-[10.5px] font-medium text-amber-ink">
                        Needs follow-up
                      </span>
                    ) : null}
                    {isManual ? (
                      <span className="rounded-full border border-navy/25 bg-ivory-muted px-2 py-0.5 text-[10.5px] font-medium text-navy">
                        Manual
                      </span>
                    ) : isEdited ? (
                      <span className="rounded-full border border-navy/25 bg-ivory-muted px-2 py-0.5 text-[10.5px] font-medium text-navy">
                        Edited
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isEdited ? (
                      <button
                        type="button"
                        onClick={() => {
                          onRevertQuestion(q.id);
                          setEditingId(null);
                        }}
                        className="rounded p-1.5 text-slate-ink hover:bg-ivory-muted hover:text-navy cursor-pointer"
                        title="Revert question text"
                        aria-label={`Revert question ${idx + 1}`}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setEditingId(isEditing ? null : q.id)}
                      className="rounded p-1.5 text-slate-ink hover:bg-ivory-muted hover:text-navy cursor-pointer"
                      title="Edit question"
                      aria-label={`Edit question ${idx + 1}`}
                    >
                      <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCopyOne(q.id, formatSingleQuestionText(q))}
                      className="rounded p-1.5 text-slate-ink hover:bg-ivory-muted hover:text-navy cursor-pointer"
                      title="Copy this question"
                      aria-label={`Copy question ${idx + 1}`}
                    >
                      {copiedKey === q.id ? (
                        <Check className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <textarea
                    rows={2}
                    autoFocus
                    value={q.question}
                    onChange={(event) => onUpdateQuestion(q.id, event.target.value)}
                    aria-label={`Question ${idx + 1} text`}
                    className="mt-2.5 w-full rounded border border-teal bg-ivory/30 px-2.5 py-1.5 text-[14px] text-navy focus:outline-none"
                  />
                ) : (
                  <h3 className="mt-2 text-[14.5px] font-semibold leading-snug text-navy">
                    {q.question}
                  </h3>
                )}

                <p className="mt-1 text-[12px] text-slate-ink">
                  <span className="font-medium text-navy">Priority rule:</span> {q.reason}
                </p>

                {q.evidence ? (
                  <div className="mt-2.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-ink">
                      Original client quote (immutable)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onHighlight({
                          start: q.evidence!.start,
                          end: q.evidence!.end,
                          secondaryStart: q.secondaryEvidence?.start,
                          secondaryEnd: q.secondaryEvidence?.end,
                          label: `Q${idx + 1} original evidence`,
                          tone: q.secondaryEvidence ? 'conflict' : 'unclear',
                        })
                      }
                      className="mt-1 flex w-full items-start justify-between gap-3 border-l-2 border-amber-ink/60 bg-ivory/75 px-3 py-2 text-left transition-colors hover:bg-[#FEF5E7] cursor-pointer"
                    >
                      <span className="font-serif text-[12.5px] italic text-navy">
                        &ldquo;{q.evidence.quote}&rdquo;
                        {q.secondaryEvidence ? (
                          <span className="mt-1 block">
                            vs &ldquo;{q.secondaryEvidence.quote}&rdquo;
                          </span>
                        ) : null}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-amber-ink">
                        <LocateFixed className="h-3 w-3" aria-hidden="true" />
                        [{q.evidence.start}–{q.evidence.end}]
                      </span>
                    </button>
                  </div>
                ) : null}

                <div className="mt-3 space-y-2 border-t border-rule pt-3">
                  <label
                    htmlFor={`q-answer-${q.id}`}
                    className="block text-[10.5px] font-semibold uppercase tracking-wider text-navy"
                  >
                    Client reply (stored separately as post-intake clarification)
                  </label>
                  <textarea
                    id={`q-answer-${q.id}`}
                    rows={2}
                    disabled={isApproved}
                    value={q.clientAnswer}
                    onChange={(event) => onUpdateAnswer(q.id, event.target.value)}
                    placeholder="Record the client's reply here…"
                    className="w-full rounded border border-rule-strong bg-white px-2.5 py-1.5 text-[13px] text-navy placeholder:text-slate-ink/55 focus:border-teal focus:outline-none disabled:bg-ivory/60 disabled:text-slate-ink"
                  />

                  {!isApproved && !quality.isEmpty && quality.isAmbiguous ? (
                    <div
                      role="status"
                      className="flex items-start gap-2 rounded border border-[#D97706]/35 bg-[#FEF5E7] px-3 py-2 text-[12px] text-amber-ink"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {quality.warning}{' '}
                        <span className="font-mono text-[11px]">
                          [{quality.matchedTerms.join(', ')}]
                        </span>
                      </span>
                    </div>
                  ) : null}

                  {!isApproved && !quality.isEmpty && !quality.isAmbiguous ? (
                    <div>
                      <label
                        htmlFor={`q-approved-${q.id}`}
                        className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-ink"
                      >
                        Approved requirement wording for &ldquo;{targetSectionLabel}&rdquo;
                      </label>
                      <input
                        id={`q-approved-${q.id}`}
                        type="text"
                        value={q.approvedStatement || q.clientAnswer}
                        onChange={(event) => onUpdateApprovedStatement(q.id, event.target.value)}
                        className="mt-1 w-full rounded border border-rule bg-ivory/40 px-2.5 py-1.5 text-[12.5px] text-navy focus:border-teal focus:bg-white focus:outline-none"
                      />
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {isApproved ? (
                      <>
                        <span className="text-[12px] text-teal-deep">
                          Applied to <strong>{targetSectionLabel}</strong> as a client clarification.
                        </span>
                        <button
                          type="button"
                          onClick={() => onReopenClarification(q.id)}
                          className="inline-flex items-center gap-1 rounded border border-rule-strong bg-paper px-3 py-1 text-xs font-medium text-navy hover:border-navy hover:bg-ivory-muted cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          Reopen &amp; revert
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={quality.isEmpty || quality.isAmbiguous}
                          onClick={() => onApproveClarification(q.id)}
                          className="inline-flex items-center gap-1.5 rounded bg-navy px-3 py-1.5 text-xs font-semibold text-lime transition-colors hover:bg-navy-ink disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                          title={
                            quality.isAmbiguous
                              ? 'Reply is still ambiguous — resolve ambiguity before approving'
                              : `Apply approved wording to ${targetSectionLabel}`
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Approve &amp; apply to brief
                        </button>

                        {!quality.isEmpty ? (
                          <button
                            type="button"
                            onClick={() => onMarkNeedsFollowup(q.id)}
                            className="inline-flex items-center gap-1 rounded border border-rule-strong bg-ivory px-3 py-1.5 text-xs font-medium text-navy hover:bg-ivory-muted cursor-pointer"
                          >
                            Keep unresolved (follow-up)
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
