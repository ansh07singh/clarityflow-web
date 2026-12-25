import React from 'react';
import {
  ArrowRight,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Lock,
  Trash2,
} from 'lucide-react';
import { SAMPLE_REQUESTS } from '../data/samples';

const BADGE_STYLES = {
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  rose: 'border-rose-200 bg-rose-50 text-rose-700',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  indigo: 'border-brand-200 bg-brand-50 text-brand-700',
  slate: 'border-slate-200 bg-slate-100 text-slate-600',
};

export default function PasteView({
  rawText,
  onChangeText,
  onReview,
  onSelectSample,
  validationError,
  onClearError,
  hasAnalysis,
  onReturnToReview,
  aiActive = false,
  isAnalyzing = false,
  onOpenAiSettings,
}) {
  const trimmed = rawText.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;

  const handleKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onReview();
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 animate-fade-in">
      {/* Hero */}
      <div className="mb-8 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-subtle">
          <Lock className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <span>Runs 100% locally in your browser • Zero invented details</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Turn vague client requests into{' '}
          <span className="text-brand-600">evidence-backed briefs</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Paste any messy email, WhatsApp note, or chat message. ClarityFlow quotes every confirmed
          fact, flags risky vague phrases and conflicts, and marks unanswered decisions strictly as{' '}
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-800">
            To be confirmed
          </span>
          .
        </p>
      </div>

      {/* Input Card */}
      <section
        aria-label="Client project request input"
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card"
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <label htmlFor="client-request-input" className="text-xs font-semibold text-slate-700">
            Original Client Message
          </label>
          <div className="flex items-center gap-3 text-[11px] text-slate-500 tabular-nums">
            <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
            <span className="h-3 w-px bg-slate-200" aria-hidden="true" />
            <span>{rawText.length} chars</span>
            {rawText.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onChangeText('');
                  onClearError();
                }}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-slate-500 transition hover:bg-slate-200/60 hover:text-slate-800"
                aria-label="Clear client request text"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="p-5">
          <textarea
            id="client-request-input"
            value={rawText}
            onChange={(e) => {
              onChangeText(e.target.value);
              if (validationError) onClearError();
            }}
            onKeyDown={handleKeyDown}
            rows={5}
            placeholder='Example: "Build a modern website quickly." or paste a full client email, Slack thread, or WhatsApp message…'
            aria-invalid={Boolean(validationError)}
            aria-describedby={validationError ? 'input-validation-error' : 'input-helper-text'}
            className={[
              'w-full resize-y rounded-xl border bg-slate-50/50 px-4 py-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition focus:bg-white',
              validationError
                ? 'border-rose-300 ring-2 ring-rose-100 focus:border-rose-400'
                : 'border-slate-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-100',
            ].join(' ')}
          />

          {/* Inline validation banner */}
          {validationError && (
            <div
              id="input-validation-error"
              role="alert"
              className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-relaxed text-rose-800 animate-fade-in"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <div>
                <p className="font-semibold text-rose-900">Unable to analyze this input yet</p>
                <p className="mt-0.5 text-rose-700">{validationError.message}</p>
              </div>
            </div>
          )}

          {/* Action Row */}
          <div className="mt-4 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <p id="input-helper-text">
                Tip:{' '}
                <kbd className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                  Ctrl
                </kbd>{' '}
                +{' '}
                <kbd className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                  Enter
                </kbd>{' '}
                to analyze.
              </p>
              <button
                type="button"
                onClick={onOpenAiSettings}
                className={[
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition',
                  aiActive
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100/70'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100',
                ].join(' ')}
              >
                <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                {aiActive ? 'Hybrid AI + Guardrail ON' : 'Deterministic only • AI Assist'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              {hasAnalysis && (
                <button
                  type="button"
                  onClick={onReturnToReview}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Back to Review
                </button>
              )}
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={onReview}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.99] disabled:cursor-wait disabled:opacity-75"
              >
                <span>{isAnalyzing ? 'Analyzing…' : 'Review Request'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* One-click Sample Requests */}
      <section aria-label="Sample client requests" className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              One-Click Sample Requests
            </h2>
          </div>
          <span className="text-[11px] text-slate-400">Instant testing — no typing needed</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-subtle transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                    {sample.label}
                  </span>
                  <span
                    className={[
                      'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium',
                      BADGE_STYLES[sample.badgeTone] || BADGE_STYLES.slate,
                    ].join(' ')}
                  >
                    {sample.badge}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500">{sample.description}</p>
                {sample.text ? (
                  <p className="mt-2.5 line-clamp-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2 font-mono text-[11px] leading-relaxed text-slate-600">
                    &ldquo;{sample.text}&rdquo;
                  </p>
                ) : (
                  <p className="mt-2.5 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-[11px] italic text-slate-400">
                    &lt;empty string — triggers validation&gt;
                  </p>
                )}
              </div>
              <div className="mt-3 flex items-center gap-1 text-[11px] font-medium text-brand-600 opacity-85 transition group-hover:opacity-100">
                <span>Try sample</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Subtle Principles Row */}
      <section className="mt-10 grid grid-cols-1 gap-3 border-t border-slate-200/70 pt-6 sm:grid-cols-3">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-slate-800">Confirmed = Verbatim Quote</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Every fact links to an exact substring inside the original text.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-slate-800">Unclear = Risk Flagged</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Subjective adjectives and conflicting constraints are highlighted early.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-slate-800">Missing = To Be Confirmed</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              We never fabricate budgets, page counts, deadlines, or approvers.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
