import { useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  LocateFixed,
  PencilLine,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { ChecklistItem, ExcludedItem } from '@shared/briefBuilder';
import type { SourceHighlight } from './SourceViewer';

interface ChecklistTabProps {
  checklist: ChecklistItem[];
  excludedItems: ExcludedItem[];
  onToggleItem: (id: string) => void;
  onUpdateItem: (id: string, title: string) => void;
  onRevertItem: (id: string) => void;
  onAddItem: (title: string) => void;
  onRemoveItem: (id: string) => void;
  onHighlight: (highlight: SourceHighlight) => void;
  onCopyChecklist: () => void;
  isCopied: boolean;
}

export function ChecklistTab({
  checklist,
  excludedItems,
  onToggleItem,
  onUpdateItem,
  onRevertItem,
  onAddItem,
  onRemoveItem,
  onHighlight,
  onCopyChecklist,
  isCopied,
}: ChecklistTabProps) {
  const [newTitle, setNewTitle] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const doneCount = checklist.filter((item) => item.checked).length;

  const handleAdd = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = newTitle.trim();
    if (!cleaned) return;
    onAddItem(cleaned);
    setNewTitle('');
  };

  return (
    <div className="space-y-5">
      {/* Header & Copy */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rule-strong bg-paper px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy">
            Deliverables Checklist
          </p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-ink">
            {doneCount} of {checklist.length} checked · confirmed actionable deliverables only
          </p>
        </div>

        <button
          type="button"
          onClick={onCopyChecklist}
          className="inline-flex items-center gap-1.5 rounded border border-rule-strong bg-ivory px-3 py-1.5 text-xs font-medium text-navy transition-colors hover:border-navy hover:bg-ivory-muted cursor-pointer"
        >
          {isCopied ? (
            <>
              <Check className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
              <span>Copied checklist</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy checklist</span>
            </>
          )}
        </button>
      </div>

      {/* Add manual deliverable */}
      <form onSubmit={handleAdd} className="flex gap-2">
        <label htmlFor="add-deliverable-input" className="sr-only">
          Add manual deliverable
        </label>
        <input
          id="add-deliverable-input"
          type="text"
          value={newTitle}
          onChange={(event) => setNewTitle(event.target.value)}
          placeholder="Add a manual deliverable (labelled as non-source)…"
          className="flex-1 rounded border border-rule-strong bg-paper px-3 py-2 text-[13.5px] text-navy placeholder:text-slate-ink/60 focus:border-teal focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newTitle.trim()}
          className="inline-flex items-center gap-1 rounded bg-navy px-3.5 py-2 text-xs font-semibold text-lime transition-colors hover:bg-navy-ink disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </button>
      </form>

      {/* Required deliverables list */}
      {checklist.length === 0 ? (
        <div className="rounded-lg border border-dashed border-rule-strong bg-paper px-5 py-7 text-center">
          <p className="text-[14px] font-medium text-navy">
            No confirmed actionable deliverables yet.
          </p>
          <p className="mt-1 text-[12.5px] text-slate-ink">
            Ambiguous or conflicting items stay out of this checklist until confirmed with the client. You can still add manual items above.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-rule rounded-lg border border-rule-strong bg-paper">
          {checklist.map((item) => {
            const isEditing = editingId === item.id;
            const isManual = item.provenance === 'user_added';
            const isEdited = item.provenance === 'user_edited';

            return (
              <li key={item.id} className="flex items-start gap-3 px-4 py-3.5">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggleItem(item.id)}
                  aria-label={`Mark "${item.title}" complete`}
                  className="mt-1 h-4 w-4 shrink-0 rounded accent-teal cursor-pointer"
                />
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <input
                      type="text"
                      autoFocus
                      value={item.title}
                      onChange={(event) => onUpdateItem(item.id, event.target.value)}
                      onBlur={() => setEditingId(null)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === 'Escape') {
                          setEditingId(null);
                        }
                      }}
                      aria-label="Edit deliverable title"
                      className="w-full rounded border border-teal bg-ivory/30 px-2.5 py-1 text-[14px] text-navy focus:outline-none"
                    />
                  ) : (
                    <p
                      className={`text-[14px] font-medium leading-snug ${
                        item.checked
                          ? 'text-slate-ink line-through decoration-slate-ink/45'
                          : 'text-navy'
                      }`}
                    >
                      {item.title}
                    </p>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                    {isManual ? (
                      <span className="rounded-full border border-navy/25 bg-ivory-muted px-2 py-0.5 font-medium text-navy">
                        Manual — not from client request
                      </span>
                    ) : isEdited ? (
                      <span className="rounded-full border border-navy/25 bg-ivory-muted px-2 py-0.5 font-medium text-navy">
                        Edited manually
                      </span>
                    ) : (
                      <span className="rounded-full border border-teal/30 bg-teal-tint px-2 py-0.5 font-medium text-teal-deep">
                        Source-confirmed
                      </span>
                    )}

                    {item.evidence ? (
                      <button
                        type="button"
                        onClick={() =>
                          onHighlight({
                            start: item.evidence!.start,
                            end: item.evidence!.end,
                            label: item.title,
                            tone: 'confirmed',
                          })
                        }
                        className="inline-flex items-center gap-1 font-mono text-[10.5px] text-teal-deep hover:underline cursor-pointer"
                      >
                        <LocateFixed className="h-3 w-3" aria-hidden="true" />
                        [{item.evidence.start}–{item.evidence.end}]
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  {isEdited ? (
                    <button
                      type="button"
                      onClick={() => onRevertItem(item.id)}
                      className="rounded p-1.5 text-slate-ink hover:bg-ivory-muted hover:text-navy cursor-pointer"
                      title="Revert to original verified text"
                      aria-label={`Revert ${item.title}`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setEditingId(isEditing ? null : item.id)}
                    className="rounded p-1.5 text-slate-ink hover:bg-ivory-muted hover:text-navy cursor-pointer"
                    title="Edit item"
                    aria-label={`Edit ${item.title}`}
                  >
                    <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    className="rounded p-1.5 text-slate-ink hover:bg-[#FCECEB] hover:text-rose-ink cursor-pointer"
                    title="Remove item"
                    aria-label={`Remove ${item.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Explicit exclusions kept strictly separate */}
      <section
        aria-labelledby="excluded-items-heading"
        className="rounded-lg border border-rule-strong bg-ivory/70"
      >
        <div className="flex items-center gap-2 border-b border-rule px-4 py-3">
          <Ban className="h-4 w-4 text-rose-ink" aria-hidden="true" />
          <h3
            id="excluded-items-heading"
            className="text-xs font-semibold uppercase tracking-[0.12em] text-navy"
          >
            Explicitly Excluded ({excludedItems.length})
          </h3>
        </div>

        {excludedItems.length === 0 ? (
          <p className="px-4 py-3.5 text-[12.5px] text-slate-ink">
            No confirmed out-of-scope exclusions detected in this request.
          </p>
        ) : (
          <ul className="divide-y divide-rule">
            {excludedItems.map((excl) => (
              <li
                key={excl.id}
                className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-[13px]"
              >
                <span className="text-navy">{excl.title}</span>
                <button
                  type="button"
                  onClick={() =>
                    onHighlight({
                      start: excl.evidence.start,
                      end: excl.evidence.end,
                      label: 'Excluded from scope',
                      tone: 'confirmed',
                    })
                  }
                  className="inline-flex shrink-0 items-center gap-1 font-mono text-[10.5px] text-rose-ink hover:underline cursor-pointer"
                >
                  <LocateFixed className="h-3 w-3" aria-hidden="true" />
                  [{excl.evidence.start}–{excl.evidence.end}]
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
