import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  LocateFixed,
  PencilLine,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type { ClarificationQuestion, QuestionPriority } from '@shared/briefBuilder';
import { REQUIREMENT_CATEGORY_LABELS } from '@shared/schemas';
import { formatSingleQuestionText } from '@shared/export';
import type { SourceHighlight } from './SourceViewer';

interface QuestionsTabProps {
  questions: ClarificationQuestion[];
  onUpdateQuestion: (id: string, text: string) => void;
  onRevertQuestion: (id: string) => void;
  onUpdateAnswer: (id: string, answer: string) => void;
  onToggleResolved: (id: string) => void;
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
  onUpdateQuestion,
  onRevertQuestion,
  onUpdateAnswer,
  onToggleResolved,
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
            Client Clarification Questions
          </p>
          <p className="mt-0.5 text-[12px] text-slate-ink">
            Prioritised High → Low by scope, timeline, budget, dependency &amp; acceptance impact ·{' '}
            <span className="font-mono tabular-nums">{resolvedCount}/{questions.length}</span> resolved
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
            All extracted categories were confirmed without detected conflicts. Add a custom question above if needed.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {questions.map((q, idx) => {
            const isEditing = editingId === q.id;
            const isEdited = q.provenance === 'user_edited';
            const isManual = q.provenance === 'user_added';

            return (
              <li
                key={q.id}
                className={`rounded-lg border p-4 transition-colors ${
                  q.resolved
                    ? 'border-teal/35 bg-teal-tint/40'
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
                        title="Revert question to original"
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
                    <button
                      type="button"
                      onClick={() => onToggleResolved(q.id)}
                      aria-pressed={q.resolved}
                      className={`ml-1 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        q.resolved
                          ? 'border-teal bg-teal text-white'
                          : 'border-rule-strong bg-ivory text-slate-ink hover:border-teal hover:text-teal-deep'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      {q.resolved ? 'Resolved' : 'Resolve'}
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
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onHighlight({
                          start: q.evidence!.start,
                          end: q.evidence!.end,
                          secondaryStart: q.secondaryEvidence?.start,
                          secondaryEnd: q.secondaryEvidence?.end,
                          label: `Q${idx + 1} evidence`,
                          tone: q.secondaryEvidence ? 'conflict' : 'unclear',
                        })
                      }
                      className="flex w-full items-start justify-between gap-3 border-l-2 border-amber-ink/60 bg-ivory/75 px-3 py-2 text-left transition-colors hover:bg-[#FEF5E7] cursor-pointer"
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

                <div className="mt-3">
                  <label
                    htmlFor={`q-answer-${q.id}`}
                    className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-ink"
                  >
                    Client reply (optional — keeps original quote intact)
                  </label>
                  <textarea
                    id={`q-answer-${q.id}`}
                    rows={1}
                    value={q.clientAnswer}
                    onChange={(event) => onUpdateAnswer(q.id, event.target.value)}
                    placeholder="Record the client's response once received…"
                    className="mt-1 w-full rounded border border-rule bg-ivory/40 px-2.5 py-1.5 text-[12.5px] text-navy placeholder:text-slate-ink/55 focus:border-teal focus:bg-white focus:outline-none"
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
