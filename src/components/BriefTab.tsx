import { useState } from 'react';
import { Check, Copy, LocateFixed, PencilLine, RotateCcw } from 'lucide-react';
import {
  canMarkSectionNonApplicable,
  type BriefSection,
  type BriefSectionKey,
} from '@shared/briefBuilder';
import type { SourceHighlight } from './SourceViewer';

interface BriefTabProps {
  sections: BriefSection[];
  onUpdateSection: (key: BriefSectionKey, value: string) => void;
  onRevertSection: (key: BriefSectionKey) => void;
  onToggleNonApplicable: (key: BriefSectionKey) => void;
  onHighlight: (highlight: SourceHighlight) => void;
  onCopyBrief: () => void;
  isCopied: boolean;
}

export function BriefTab({
  sections,
  onUpdateSection,
  onRevertSection,
  onToggleNonApplicable,
  onHighlight,
  onCopyBrief,
  isCopied,
}: BriefTabProps) {
  const [editingKey, setEditingKey] = useState<BriefSectionKey | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rule-strong bg-paper px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy">
            Editable Project Brief
          </p>
          <p className="mt-0.5 text-[12px] text-slate-ink">
            Original client evidence stays separated from post-intake clarifications and manual edits.
          </p>
        </div>

        <button
          type="button"
          onClick={onCopyBrief}
          className="inline-flex items-center gap-1.5 rounded border border-rule-strong bg-ivory px-3 py-1.5 text-xs font-medium text-navy transition-colors hover:border-navy hover:bg-ivory-muted cursor-pointer"
        >
          {isCopied ? (
            <>
              <Check className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
              <span>Copied brief</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy brief</span>
            </>
          )}
        </button>
      </div>

      <div className="divide-y divide-rule rounded-lg border border-rule-strong bg-paper">
        {sections.map((section) => {
          const isEditing = editingKey === section.key;
          const isEdited = section.provenance === 'user_edited';
          const isClarified = section.provenance === 'client_clarified';
          const isNA = section.nonApplicable;

          return (
            <section
              key={section.key}
              aria-labelledby={`brief-section-${section.key}`}
              className={`px-5 py-4 ${isNA ? 'bg-ivory/50' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    id={`brief-section-${section.key}`}
                    className={`text-[13px] font-semibold uppercase tracking-[0.06em] ${
                      isNA ? 'text-slate-ink' : 'text-navy'
                    }`}
                  >
                    {section.label}
                  </h3>

                  {isNA ? (
                    <span className="inline-flex items-center rounded-full border border-rule-strong bg-ivory-muted px-2 py-0.5 text-[11px] font-medium text-slate-ink">
                      Not applicable
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        section.status === 'confirmed'
                          ? 'border-teal/30 bg-teal-tint text-teal-deep'
                          : 'border-[#9B2219]/30 bg-[#FCECEB] text-rose-ink'
                      }`}
                    >
                      {section.status === 'confirmed' ? 'Confirmed' : 'To be confirmed'}
                    </span>
                  )}

                  {isClarified && !isNA ? (
                    <span className="inline-flex items-center rounded-full border border-navy/25 bg-[#EAF2F8] px-2 py-0.5 text-[11px] font-medium text-navy">
                      Client clarification
                    </span>
                  ) : null}

                  {isEdited && !isNA ? (
                    <span className="inline-flex items-center rounded-full border border-navy/25 bg-ivory-muted px-2 py-0.5 text-[11px] font-medium text-navy">
                      Edited manually
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {canMarkSectionNonApplicable(section.key) ? (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleNonApplicable(section.key);
                        setEditingKey(null);
                      }}
                      className="rounded px-2 py-1 text-[11px] font-medium text-slate-ink hover:bg-ivory-muted hover:text-navy cursor-pointer"
                    >
                      {isNA ? 'Restore' : 'Mark N/A'}
                    </button>
                  ) : null}

                  {!isNA && isEdited ? (
                    <button
                      type="button"
                      onClick={() => {
                        onRevertSection(section.key);
                        setEditingKey(null);
                      }}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11.5px] font-medium text-slate-ink hover:bg-ivory-muted hover:text-navy cursor-pointer"
                      aria-label={`Revert ${section.label} to original verified value`}
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Revert
                    </button>
                  ) : null}

                  {!isNA ? (
                    <button
                      type="button"
                      onClick={() => setEditingKey(isEditing ? null : section.key)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11.5px] font-medium text-slate-ink hover:bg-ivory-muted hover:text-navy cursor-pointer"
                      aria-label={isEditing ? `Finish editing ${section.label}` : `Edit ${section.label}`}
                    >
                      <PencilLine className="h-3 w-3" aria-hidden="true" />
                      {isEditing ? 'Done' : 'Edit'}
                    </button>
                  ) : null}
                </div>
              </div>

              {isNA ? (
                <p className="mt-2 text-[13px] italic text-slate-ink">
                  Marked non-applicable for this request and excluded from the readiness count.
                </p>
              ) : isEditing ? (
                <div className="mt-2.5 space-y-2">
                  <textarea
                    rows={Math.max(2, Math.min(6, section.value.split('\n').length + 1))}
                    autoFocus
                    value={section.value}
                    onChange={(event) => onUpdateSection(section.key, event.target.value)}
                    aria-label={`${section.label} text`}
                    className="w-full resize-y rounded border border-teal bg-ivory/30 px-3 py-2 text-[14px] leading-relaxed text-navy focus:outline-none"
                  />
                  <p className="text-[11.5px] text-slate-ink">
                    Manual edits are labelled clearly and never alter the immutable original client request.
                  </p>
                </div>
              ) : (
                <p
                  className={`mt-2 whitespace-pre-line text-[14.5px] leading-relaxed ${
                    section.value.trim() === 'To be confirmed'
                      ? 'font-mono text-[13px] italic text-rose-ink'
                      : 'text-navy'
                  }`}
                >
                  {section.value}
                </p>
              )}

              {!isNA && section.unresolvedNote && !isEdited && !isClarified ? (
                <p className="mt-1.5 text-[12px] text-slate-ink">{section.unresolvedNote}</p>
              ) : null}

              {/* Original immutable source quotes */}
              {!isNA && section.evidenceRefs.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {section.evidenceRefs.map((ref, idx) => (
                    <button
                      key={`${ref.start}-${ref.end}-${idx}`}
                      type="button"
                      onClick={() =>
                        onHighlight({
                          start: ref.start,
                          end: ref.end,
                          label: section.label,
                          tone: 'confirmed',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded border border-rule bg-ivory/75 px-2 py-1 font-mono text-[10.5px] text-teal-deep transition-colors hover:border-teal hover:bg-lime/25 cursor-pointer"
                    >
                      <LocateFixed className="h-3 w-3" aria-hidden="true" />
                      Original quote [{ref.start}–{ref.end}]
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Post-intake client clarifications (strictly separate from source quotes) */}
              {!isNA && section.clarifications.length > 0 ? (
                <ul className="mt-2.5 space-y-1.5">
                  {section.clarifications.map((c) => (
                    <li
                      key={c.questionId}
                      className="rounded border-l-2 border-navy/50 bg-[#EAF2F8]/65 px-3 py-1.5 text-[12px] text-navy"
                    >
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-ink">
                        Post-intake client clarification (not original source quote)
                      </span>
                      <p className="mt-0.5">{c.statement}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
