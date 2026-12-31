import { useEffect, useRef, useState } from 'react';
import type { AnalyzeResponse, HealthResponse } from '@shared/schemas';
import { AnalysisPreview } from './components/AnalysisPreview';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { RequestComposer } from './components/RequestComposer';
import { SampleList } from './components/SampleList';
import { SAMPLE_REQUESTS, type SampleRequest } from './data/sampleRequests';
import { ApiClientError, fetchApiHealth, submitProjectRequest } from './lib/api';

export function App() {
  const [requestText, setRequestText] = useState('');
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<ApiClientError | null>(null);
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let active = true;
    fetchApiHealth().then((result) => {
      if (active) setHealth(result);
    });
    return () => {
      active = false;
    };
  }, []);

  const activeSample =
    SAMPLE_REQUESTS.find((sample) => sample.id === activeSampleId) ?? null;
  const isModifiedFromSample =
    activeSample !== null && requestText !== activeSample.text;

  const handleSelectSample = (sample: SampleRequest) => {
    setRequestText(sample.text);
    setActiveSampleId(sample.id);
    setApiError(null);
    setAnalysis(null);
    setAnnouncement(`Loaded sample request: ${sample.title}.`);

    // Move focus to the start of the composer so users read from the opening line.
    window.requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(0, 0);
      textarea.scrollTop = 0;
    });
  };

  const handleTextChange = (nextValue: string) => {
    setRequestText(nextValue);
    if (apiError) setApiError(null);
    if (nextValue.length === 0) {
      setActiveSampleId(null);
      setAnalysis(null);
    }
  };

  const handleClear = () => {
    setRequestText('');
    setActiveSampleId(null);
    setApiError(null);
    setAnalysis(null);
    setAnnouncement('Project request cleared.');
  };

  const handleAnalyze = async () => {
    setApiError(null);
    setAnalysis(null);
    setIsSubmitting(true);
    setAnnouncement('Submitting request for structured extraction.');

    try {
      const result = await submitProjectRequest(requestText);
      setAnalysis(result);
      setAnnouncement(
        `Analysis complete. ${result.requirements.length} requirements verified.`
      );
    } catch (err) {
      const clientError =
        err instanceof ApiClientError
          ? err
          : new ApiClientError('Unexpected error during analysis.', 500, 'unknown_error');
      setApiError(clientError);
      setAnnouncement(`Analysis failed: ${clientError.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const apiStatusLabel = health
    ? health.aiConfigured
      ? `API ready · ${health.model}`
      : 'API running · GEMINI_API_KEY unset'
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-navy">
      <Header />

      {/* Screen-reader live region for sample load, clear, and API events */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <main
        id="main-content"
        className="mx-auto w-full max-w-[1160px] flex-1 px-5 py-10 sm:px-8 sm:py-14 lg:py-16"
      >
        <div className="grid gap-10 lg:grid-cols-[minmax(290px,0.82fr)_minmax(0,1.18fr)] lg:gap-x-14 lg:gap-y-9">
          {/* Editorial lead */}
          <div className="lg:col-start-1 lg:row-start-1">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-teal-deep">
              Phase 2 · Backend &amp; AI Extraction
            </p>
            <h1 className="mt-3 font-serif text-[34px] font-medium leading-[1.12] tracking-[-0.02em] text-navy sm:text-[42px]">
              Start with the exact words your client sent.
            </h1>
            <p className="mt-4 max-w-[44ch] text-[15px] leading-[1.65] text-slate-ink">
              Paste one ambiguous email, chat message, or short note below. BriefReady extracts grounded requirements and keeps missing decisions marked &ldquo;To be confirmed&rdquo;.
            </p>
            {apiStatusLabel ? (
              <p className="mt-3 font-mono text-[11px] text-slate-ink">
                {apiStatusLabel}
              </p>
            ) : null}
          </div>

          {/* Primary writing surface (spans right column on desktop) */}
          <div className="lg:col-start-2 lg:row-start-1 lg:row-span-2">
            <RequestComposer
              value={requestText}
              activeSampleTitle={activeSample?.title ?? null}
              isModifiedFromSample={isModifiedFromSample}
              isSubmitting={isSubmitting}
              apiError={apiError}
              onChange={handleTextChange}
              onClear={handleClear}
              onAnalyze={handleAnalyze}
              textareaRef={textareaRef}
            />

            {analysis ? <AnalysisPreview result={analysis} /> : null}
          </div>

          {/* Single SampleList instance — below composer on mobile, left rail on desktop */}
          <div className="lg:col-start-1 lg:row-start-2">
            <SampleList
              samples={SAMPLE_REQUESTS}
              activeSampleId={activeSampleId}
              isModified={isModifiedFromSample}
              onSelectSample={handleSelectSample}
            />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default App;
