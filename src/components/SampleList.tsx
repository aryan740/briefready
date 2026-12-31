import { ArrowUpRight } from 'lucide-react';
import type { SampleRequest } from '../data/sampleRequests';

interface SampleListProps {
  samples: readonly SampleRequest[];
  activeSampleId: string | null;
  isModified: boolean;
  onSelectSample: (sample: SampleRequest) => void;
}

export function SampleList({
  samples,
  activeSampleId,
  isModified,
  onSelectSample,
}: SampleListProps) {
  return (
    <section
      aria-labelledby="sample-requests-heading"
      className="border-t border-rule pt-7"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id="sample-requests-heading"
          className="text-xs font-semibold uppercase tracking-[0.12em] text-navy"
        >
          Sample requests
        </h2>
        <span className="text-[11px] text-slate-ink">
          Fictional examples
        </span>
      </div>

      <p className="mt-1.5 text-[13px] leading-relaxed text-slate-ink">
        Select an example to inspect how ambiguous requests look inside the composer. You can edit anything freely.
      </p>

      <ul className="mt-4 divide-y divide-rule border-y border-rule">
        {samples.map((sample) => {
          const isActive = activeSampleId === sample.id;
          return (
            <li key={sample.id}>
              <button
                type="button"
                onClick={() => onSelectSample(sample)}
                aria-pressed={isActive}
                className={`group flex w-full items-start justify-between gap-4 py-3.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-l-2 border-teal bg-ivory-muted/80 pl-3.5 pr-2 -ml-px'
                    : 'pl-0.5 pr-2 hover:bg-ivory-muted/50 hover:pl-2'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-[14px] font-semibold text-navy">
                      {sample.title}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-teal-deep">
                      Sample · {sample.sourceChannel}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-slate-ink">
                    {sample.scenario}
                  </p>
                  {isActive ? (
                    <p className="mt-1 text-[11px] font-medium text-teal-deep">
                      {isModified ? 'Loaded · edited' : 'Currently loaded'}
                    </p>
                  ) : null}
                </div>

                <ArrowUpRight
                  className={`mt-1 h-4 w-4 shrink-0 transition-transform ${
                    isActive
                      ? 'text-teal'
                      : 'text-rule-strong group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-navy'
                  }`}
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
