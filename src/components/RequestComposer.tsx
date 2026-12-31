import { useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Check, Copy, Lock, RotateCcw } from 'lucide-react';
import type { ApiClientError } from '../lib/api';
import {
  copyToClipboard,
  MAX_REQUEST_CHARS,
  validateProjectRequest,
} from '../lib/requestValidation';

interface RequestComposerProps {
  value: string;
  activeSampleTitle: string | null;
  isModifiedFromSample: boolean;
  isSubmitting: boolean;
  apiError: ApiClientError | null;
  onChange: (nextValue: string) => void;
  onClear: () => void;
  onAnalyze: () => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
}

export function RequestComposer({
  value,
  activeSampleTitle,
  isModifiedFromSample,
  isSubmitting,
  apiError,
  onChange,
  onClear,
  onAnalyze,
  textareaRef,
}: RequestComposerProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copyTimerRef = useRef<number | null>(null);

  const validation = validateProjectRequest(value);
  const hasContent = value.length > 0;
  const isInvalid =
    validation.status === 'too_short' || validation.status === 'too_long';

  const handleCopy = async () => {
    const ok = await copyToClipboard(value);
    setCopyState(ok ? 'copied' : 'failed');
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyState('idle');
    }, 2000);
  };

  const handleClear = () => {
    onClear();
    setCopyState('idle');
    textareaRef.current?.focus();
  };

  return (
    <section aria-labelledby="composer-heading">
      <div className="rounded-lg border border-rule-strong bg-paper">
        {/* Sheet header */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-rule px-5 py-3.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
            <label
              id="composer-heading"
              htmlFor="project-request-input"
              className="text-xs font-semibold uppercase tracking-[0.12em] text-navy"
            >
              Project request
            </label>
            {activeSampleTitle ? (
              <span className="font-mono text-[11px] text-teal-deep">
                Sample: {activeSampleTitle}
                {isModifiedFromSample ? ' (edited)' : ''}
              </span>
            ) : null}
          </div>

          <div
            className="flex items-center gap-3 font-mono text-[11px] tabular-nums"
            aria-live="off"
          >
            {validation.wordCount > 0 ? (
              <span className="text-slate-ink">
                {validation.wordCount.toLocaleString()} word
                {validation.wordCount === 1 ? '' : 's'}
              </span>
            ) : null}
            <span
              className={
                validation.status === 'too_long'
                  ? 'font-medium text-rose-ink'
                  : 'text-slate-ink'
              }
            >
              {validation.charCount.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()} chars
            </span>
          </div>
        </div>

        {/* Writing surface */}
        <div className="px-5 pt-4 pb-3">
          <textarea
            ref={textareaRef}
            id="project-request-input"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            disabled={isSubmitting}
            rows={12}
            spellCheck="true"
            placeholder="Paste an email, Slack message, or inquiry note from a client here. Short requests like “Need a website ASAP” are welcome."
            aria-invalid={isInvalid}
            aria-describedby="composer-validation composer-privacy"
            className="w-full min-h-[280px] resize-y rounded border border-transparent bg-transparent px-2 py-1.5 font-serif text-[16px] leading-[1.72] text-navy placeholder:text-slate-ink/55 focus:border-teal/40 focus:bg-ivory/25 focus:outline-none disabled:opacity-70 sm:text-[17px]"
          />

          <p
            id="composer-validation"
            role="status"
            aria-live="polite"
            className={`mt-2 min-h-[20px] border-t border-rule/70 pt-3 text-[12.5px] ${
              validation.status === 'too_long'
                ? 'font-medium text-rose-ink'
                : validation.status === 'too_short' || validation.status === 'short_valid'
                  ? 'text-amber-ink'
                  : validation.status === 'valid'
                    ? 'font-medium text-teal-deep'
                    : 'text-slate-ink'
            }`}
          >
            {validation.message}
          </p>

          {isSubmitting ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-3 flex items-center gap-2.5 rounded border border-teal/35 bg-teal-tint/65 px-3.5 py-2.5 text-[12.5px] font-medium text-teal-deep"
            >
              <span
                className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-teal border-t-transparent"
                aria-hidden="true"
              />
              <span>Extracting structured requirements and verifying quotes in the Evidence Gate…</span>
            </div>
          ) : null}

          {apiError ? (
            <div
              role="alert"
              className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded border border-[#9B2219]/35 bg-[#FCECEB] px-3.5 py-2.5 text-[12.5px] text-navy"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-ink"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-rose-ink">
                    {apiError.code === 'missing_key'
                      ? 'Gemini API key not configured'
                      : apiError.code === 'network_error'
                        ? 'Backend API unreachable'
                        : apiError.code === 'timeout'
                          ? 'AI request timed out'
                          : 'Analysis unavailable'}
                  </p>
                  <p className="mt-0.5 text-slate-ink">{apiError.message}</p>
                </div>
              </div>
              {['upstream_error', 'timeout', 'rate_limited', 'network_error'].includes(
                apiError.code
              ) ? (
                <button
                  type="button"
                  onClick={onAnalyze}
                  disabled={!validation.isValid || isSubmitting}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded border border-navy bg-navy px-3 py-1.5 text-xs font-semibold text-lime transition-colors hover:bg-navy-ink disabled:opacity-45 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry analysis
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Footer actions & transparent third-party AI privacy disclosure */}
        <div className="flex flex-col gap-3 rounded-b-lg border-t border-rule bg-ivory/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p
            id="composer-privacy"
            className="flex items-start gap-2 text-[11.5px] leading-snug text-slate-ink"
          >
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal" aria-hidden="true" />
            <span>
              When you analyse, text is sent through our server to Google&rsquo;s Gemini API. BriefReady does not store or log requests — do not paste confidential client information.
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleClear}
              disabled={!hasContent || isSubmitting}
              className="inline-flex items-center gap-1.5 rounded border border-rule-strong bg-paper px-3 py-1.5 text-xs font-medium text-navy transition-colors hover:border-navy hover:bg-ivory-muted disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!hasContent || isSubmitting}
              className="inline-flex items-center gap-1.5 rounded border border-rule-strong bg-paper px-3 py-1.5 text-xs font-medium text-navy transition-colors hover:border-navy hover:bg-ivory-muted disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              {copyState === 'copied' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : copyState === 'failed' ? (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy failed</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy text</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onAnalyze}
              disabled={!validation.isValid || isSubmitting}
              className="inline-flex items-center gap-1.5 rounded bg-navy px-3.5 py-1.5 text-xs font-semibold text-lime transition-colors hover:bg-navy-ink disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <span>{isSubmitting ? 'Analysing…' : 'Analyse request'}</span>
              {!isSubmitting ? (
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : null}
            </button>
          </div>
        </div>
      </div>

      <p className="mt-3.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-1 text-[12px] leading-relaxed text-slate-ink">
        <span className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-navy">
          BriefReady
        </span>
        <span>
          Extracts requirements via Gemini, verifies every quote in the independent Evidence Gate, and builds an editable brief, checklist, and client questions.
        </span>
      </p>
    </section>
  );
}
