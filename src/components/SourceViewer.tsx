import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { DetectedConflict, VerifiedRequirement } from '@shared/schemas';

export interface SourceHighlight {
  start: number;
  end: number;
  secondaryStart?: number;
  secondaryEnd?: number;
  label: string;
  tone: 'confirmed' | 'unclear' | 'conflict';
}

interface SourceViewerProps {
  sourceText: string;
  requirements: VerifiedRequirement[];
  conflicts: DetectedConflict[];
  activeHighlight: SourceHighlight | null;
  onSelectRequirement: (requirementId: string) => void;
}

type SpanKind =
  | 'plain'
  | 'confirmed'
  | 'unclear'
  | 'conflict'
  | 'active'
  | 'conflict_active';

interface TextSegment {
  start: number;
  end: number;
  text: string;
  kind: SpanKind;
  requirementId?: string;
}

export function SourceViewer({
  sourceText,
  requirements,
  conflicts,
  activeHighlight,
  onSelectRequirement,
}: SourceViewerProps) {
  const [showAllSpans, setShowAllSpans] = useState(true);
  const activeMarkRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (activeHighlight && activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeHighlight]);

  const segments = useMemo<TextSegment[]>(() => {
    const len = sourceText.length;
    if (len === 0) return [];

    const kinds: SpanKind[] = new Array(len).fill('plain');
    const reqIds: Array<string | undefined> = new Array(len).fill(undefined);

    if (showAllSpans) {
      // Paint confirmed first, then unclear, then conflicts so higher-risk spans remain visible.
      const order = ['confirmed', 'unclear'] as const;
      for (const status of order) {
        for (const req of requirements) {
          if (req.status !== status || req.quoteStart === null || req.quoteEnd === null) {
            continue;
          }
          const start = Math.max(0, Math.min(len, req.quoteStart));
          const end = Math.max(start, Math.min(len, req.quoteEnd));
          for (let i = start; i < end; i++) {
            kinds[i] = status;
            reqIds[i] = req.id;
          }
        }
      }

      for (const conflict of conflicts) {
        for (const [s, e] of [
          [conflict.startA, conflict.endA],
          [conflict.startB, conflict.endB],
        ]) {
          const start = Math.max(0, Math.min(len, s));
          const end = Math.max(start, Math.min(len, e));
          for (let i = start; i < end; i++) {
            kinds[i] = 'conflict';
          }
        }
      }
    }

    if (activeHighlight) {
      const activeKind: SpanKind =
        activeHighlight.tone === 'conflict' ? 'conflict_active' : 'active';
      const ranges: Array<[number, number]> = [
        [activeHighlight.start, activeHighlight.end],
      ];
      if (
        typeof activeHighlight.secondaryStart === 'number' &&
        typeof activeHighlight.secondaryEnd === 'number'
      ) {
        ranges.push([activeHighlight.secondaryStart, activeHighlight.secondaryEnd]);
      }
      for (const [s, e] of ranges) {
        const start = Math.max(0, Math.min(len, s));
        const end = Math.max(start, Math.min(len, e));
        for (let i = start; i < end; i++) {
          kinds[i] = activeKind;
        }
      }
    }

    const result: TextSegment[] = [];
    let i = 0;
    while (i < len) {
      const kind = kinds[i];
      const requirementId = reqIds[i];
      let j = i + 1;
      while (j < len && kinds[j] === kind && reqIds[j] === requirementId) {
        j += 1;
      }
      result.push({
        start: i,
        end: j,
        text: sourceText.slice(i, j),
        kind,
        requirementId,
      });
      i = j;
    }

    return result;
  }, [sourceText, requirements, conflicts, activeHighlight, showAllSpans]);

  const classMap: Record<Exclude<SpanKind, 'plain'>, string> = {
    confirmed: 'ev-mark ev-mark-confirmed',
    unclear: 'ev-mark ev-mark-unclear',
    conflict: 'ev-mark ev-mark-conflict',
    active: 'ev-mark ev-mark-active',
    conflict_active: 'ev-mark ev-mark-conflict-active',
  };

  return (
    <aside
      aria-label="Original client request source highlights"
      className="flex flex-col rounded-lg border border-rule-strong bg-paper lg:sticky lg:top-6 lg:max-h-[calc(100vh-48px)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-navy">
          Original source
        </h2>
        <button
          type="button"
          onClick={() => setShowAllSpans((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-ink transition-colors hover:bg-ivory-muted hover:text-navy cursor-pointer"
        >
          {showAllSpans ? (
            <>
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Focus only</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Show all</span>
            </>
          )}
        </button>
      </div>

      {activeHighlight ? (
        <div className="flex items-center justify-between gap-3 border-b border-rule bg-navy px-4 py-2 text-[11px] text-ivory">
          <span className="truncate font-medium">
            Spotlight: <span className="text-lime">{activeHighlight.label}</span>
          </span>
          <span className="shrink-0 font-mono tabular-nums text-ivory/80">
            [{activeHighlight.start}–{activeHighlight.end}]
            {typeof activeHighlight.secondaryStart === 'number' &&
            typeof activeHighlight.secondaryEnd === 'number'
              ? ` · [${activeHighlight.secondaryStart}–${activeHighlight.secondaryEnd}]`
              : ''}
          </span>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 border-b border-rule bg-ivory/60 px-4 py-2 text-[11px] text-slate-ink">
          <span>Select any quote or conflict to spotlight its exact span</span>
          <span className="font-mono shrink-0">{sourceText.length.toLocaleString()} chars</span>
        </div>
      )}

      <div className="overflow-y-auto px-5 py-4">
        <p className="whitespace-pre-wrap break-words font-serif text-[15px] leading-[1.78] text-navy">
          {segments.map((seg) => {
            if (seg.kind === 'plain') {
              return <span key={seg.start}>{seg.text}</span>;
            }
            const isTargetStart =
              activeHighlight !== null && seg.start === activeHighlight.start;
            return (
              <mark
                key={seg.start}
                ref={isTargetStart ? activeMarkRef : undefined}
                className={`${classMap[seg.kind]} ${seg.requirementId ? 'cursor-pointer' : ''}`}
                title={`Characters ${seg.start}–${seg.end}`}
                onClick={
                  seg.requirementId
                    ? () => onSelectRequirement(seg.requirementId!)
                    : undefined
                }
              >
                {seg.text}
              </mark>
            );
          })}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-rule px-4 py-2.5 text-[11px] text-slate-ink">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-3 rounded-[2px] border-b-2 border-teal bg-lime/40" />
          Confirmed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-3 rounded-[2px] border-b-2 border-amber-ink bg-[#FEF5E7]" />
          Unclear
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-3 rounded-[2px] border-b-2 border-rose-ink bg-[#FCECEB]" />
          Conflict
        </span>
      </div>
    </aside>
  );
}
