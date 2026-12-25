import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Quote,
  Pencil,
  Trash2,
  Check,
  X,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Zap,
  MessageSquarePlus,
  Plus,
} from 'lucide-react';
import { segmentTextWithHighlights } from '../utils/formatters';
import { TBC } from '../utils/analyzer';
import FollowUpPanel from './FollowUpPanel';

export default function ReviewView({
  analysis,
  onUpdateConfirmed,
  onRemoveConfirmed,
  onUpdateUnclearNote,
  onRemoveUnclear,
  onResolveMissing,
  onReconcileReply,
  onGoToBrief,
  onEditSource,
}) {
  const [filter, setFilter] = useState('all'); // 'all' | 'confirmed' | 'unclear' | 'missing'
  const [activeHighlight, setActiveHighlight] = useState(null); // { itemId, tone, quotes: [] }
  const [editingConfirmedId, setEditingConfirmedId] = useState(null);
  const [editingConfirmedText, setEditingConfirmedText] = useState('');
  const [openNoteId, setOpenNoteId] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [answeringMissingId, setAnsweringMissingId] = useState(null);
  const [missingDraft, setMissingDraft] = useState('');

  const cardRefs = useRef({});
  const sourceRef = useRef(null);

  const { original_request: originalText, confirmed, unclear, missing, meta } = analysis;

  // Auto-clear highlight when removed
  useEffect(() => {
    if (!activeHighlight) return;
    const stillExists =
      confirmed.some((c) => c.id === activeHighlight.itemId) ||
      unclear.some((u) => u.id === activeHighlight.itemId);
    if (!stillExists) setActiveHighlight(null);
  }, [confirmed, unclear, activeHighlight]);

  // Esc clears active highlight
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setActiveHighlight(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const conflictCount = useMemo(() => unclear.filter((u) => u.isConflict).length, [unclear]);
  const answeredMissingCount = useMemo(
    () => missing.filter((m) => m.answer && m.answer.trim()).length,
    [missing]
  );
  const remainingMissingCount = missing.length - answeredMissingCount;
  const guardrailStats = meta?.guardrailStats || { checked: 0, verified: 0, rejected: 0 };
  const verifiedQuotePct =
    guardrailStats.checked > 0
      ? Math.round((guardrailStats.verified / guardrailStats.checked) * 100)
      : null;

  // Build highlight spans for the left panel verbatim text
  const highlightSpans = useMemo(() => {
    const spans = [];

    for (const c of confirmed) {
      if (!c.evidence) continue;
      spans.push({
        quote: c.evidence,
        tone: 'confirmed',
        isActive: activeHighlight?.itemId === c.id,
        itemId: c.id,
        label: `Confirmed: ${c.category}`,
      });
    }

    for (const u of unclear) {
      if (u.evidence) {
        spans.push({
          quote: u.evidence,
          tone: 'unclear',
          isActive: activeHighlight?.itemId === u.id,
          itemId: u.id,
          label: u.isConflict ? `Conflict: ${u.phrase}` : `Unclear: ${u.category}`,
        });
      }
      if (u.secondary_evidence) {
        spans.push({
          quote: u.secondary_evidence,
          tone: 'unclear',
          isActive: activeHighlight?.itemId === u.id,
          itemId: u.id,
          label: `Conflict: ${u.phrase}`,
        });
      }
    }

    return spans;
  }, [confirmed, unclear, activeHighlight]);

  const segments = useMemo(
    () => segmentTextWithHighlights(originalText, highlightSpans),
    [originalText, highlightSpans]
  );

  const selectHighlight = (itemId, tone, quotes, label) => {
    setActiveHighlight((prev) =>
      prev?.itemId === itemId ? null : { itemId, tone, quotes: quotes.filter(Boolean), label }
    );
    if (sourceRef.current) {
      sourceRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleMarkClick = (itemId, tone) => {
    const conf = confirmed.find((c) => c.id === itemId);
    const unc = unclear.find((u) => u.id === itemId);
    if (conf) {
      setActiveHighlight({ itemId, tone: 'confirmed', quotes: [conf.evidence], label: conf.category });
      if (filter !== 'all' && filter !== 'confirmed') setFilter('all');
    } else if (unc) {
      setActiveHighlight({
        itemId,
        tone: 'unclear',
        quotes: [unc.evidence, unc.secondary_evidence].filter(Boolean),
        label: unc.isConflict ? `Conflict: ${unc.phrase}` : unc.category,
      });
      if (filter !== 'all' && filter !== 'unclear') setFilter('all');
    }
    setTimeout(() => {
      const el = cardRefs.current[itemId];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const showConfirmed = filter === 'all' || filter === 'confirmed';
  const showUnclear = filter === 'all' || filter === 'unclear';
  const showMissing = filter === 'all' || filter === 'missing';

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 animate-fade-in">
      {/* Summary Header Strip */}
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Interactive Evidence Review
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Click any <span className="font-medium text-emerald-700">Confirmed</span> or{' '}
            <span className="font-medium text-amber-700">Unclear</span> card to highlight its exact
            quote in the original request.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={onEditSource}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-subtle transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Edit Source</span>
          </button>
          <button
            type="button"
            onClick={onGoToBrief}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700 sm:px-4"
          >
            <span className="truncate">Brief &amp; Checklist</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Compact Live Metrics Bar */}
      <section
        aria-label="Live review metrics"
        className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3"
      >
        <button
          type="button"
          onClick={() => setFilter((prev) => (prev === 'confirmed' ? 'all' : 'confirmed'))}
          className={[
            'flex items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left shadow-subtle transition',
            filter === 'confirmed'
              ? 'border-emerald-500 ring-2 ring-emerald-100'
              : 'border-slate-200/90 hover:border-emerald-300',
          ].join(' ')}
        >
          <div className="min-w-0">
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
              Confirmed
            </p>
            <p className="mt-0.5 text-lg font-bold leading-none text-emerald-700 tabular-nums">
              {confirmed.length}
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter((prev) => (prev === 'unclear' ? 'all' : 'unclear'))}
          className={[
            'flex items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left shadow-subtle transition',
            filter === 'unclear'
              ? 'border-amber-500 ring-2 ring-amber-100'
              : 'border-slate-200/90 hover:border-amber-300',
          ].join(' ')}
        >
          <div className="min-w-0">
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
              Unclear
            </p>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-lg font-bold leading-none text-amber-700 tabular-nums">
                {unclear.length}
              </span>
              {conflictCount > 0 && (
                <span className="truncate text-[10px] font-medium text-orange-700">
                  ({conflictCount} conflict{conflictCount > 1 ? 's' : ''})
                </span>
              )}
            </div>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter((prev) => (prev === 'missing' ? 'all' : 'missing'))}
          className={[
            'flex items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left shadow-subtle transition',
            filter === 'missing'
              ? 'border-rose-500 ring-2 ring-rose-100'
              : 'border-slate-200/90 hover:border-rose-300',
          ].join(' ')}
        >
          <div className="min-w-0">
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
              Missing
            </p>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-lg font-bold leading-none text-rose-700 tabular-nums">
                {remainingMissingCount}
              </span>
              {answeredMissingCount > 0 && (
                <span className="truncate text-[10px] font-medium text-emerald-700">
                  ({answeredMissingCount} added)
                </span>
              )}
            </div>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>

        <div
          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-subtle"
          title="Percentage of extracted quotes verified verbatim inside the original pasted request by the Quote Verification Guardrail."
        >
          <div className="min-w-0">
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
              Verified Quotes
            </p>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-lg font-bold leading-none text-slate-900 tabular-nums">
                {verifiedQuotePct === null ? '—' : `${verifiedQuotePct}%`}
              </span>
              <span className="truncate font-mono text-[10px] text-slate-500">
                {guardrailStats.verified}/{guardrailStats.checked}
                {guardrailStats.demoted > 0 ? ` • ${guardrailStats.demoted} demoted` : ''}
              </span>
            </div>
          </div>
          <span
            className={[
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
              verifiedQuotePct === 100
                ? 'bg-emerald-50 text-emerald-600'
                : 'bg-brand-50 text-brand-600',
            ].join(' ')}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </section>

      {/* Follow-Up Reply & Multi-Turn Revision Diff */}
      <FollowUpPanel
        turnCount={meta?.turnCount || 1}
        revisionDiff={analysis.revision_diff || null}
        onReconcileReply={onReconcileReply}
        onHighlightQuote={selectHighlight}
      />

      {/* Split-Screen Grid */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
        {/* LEFT PANEL (Sticky on desktop, cleanly stacked on mobile): Verbatim Original Client Request */}
        <aside
          ref={sourceRef}
          aria-label="Original client request verbatim"
          className="min-w-0 lg:sticky lg:top-[84px] lg:col-span-5"
        >
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/75 px-4 py-3">
              <div className="flex items-center gap-2">
                <Quote className="h-4 w-4 text-brand-600" aria-hidden="true" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Original Client Request
                </h2>
              </div>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500">
                Verbatim
              </span>
            </div>

            <div className="p-5">
              <div
                className="min-h-[120px] rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-4 text-[15px] leading-8 text-slate-800 whitespace-pre-wrap break-words"
                aria-live="polite"
              >
                {segments.map((seg) => {
                  if (seg.type === 'plain') {
                    return <React.Fragment key={seg.key}>{seg.text}</React.Fragment>;
                  }
                  const isConfirmed = seg.tone === 'confirmed';
                  const className = [
                    'evidence-mark',
                    isConfirmed
                      ? seg.isActive
                        ? 'evidence-mark-confirmed-active animate-pulse-confirmed'
                        : 'evidence-mark-confirmed-idle'
                      : seg.isActive
                        ? 'evidence-mark-unclear-active animate-pulse-unclear'
                        : 'evidence-mark-unclear-idle',
                  ].join(' ');
                  return (
                    <mark
                      key={seg.key}
                      role="button"
                      tabIndex={0}
                      title={`${seg.label} — click to focus card`}
                      onClick={() => handleMarkClick(seg.itemId, seg.tone)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleMarkClick(seg.itemId, seg.tone);
                        }
                      }}
                      className={className}
                    >
                      {seg.text}
                    </mark>
                  );
                })}
              </div>

              {/* Active Highlight Status */}
              {activeHighlight ? (
                <div
                  className={[
                    'mt-3 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs animate-fade-in',
                    activeHighlight.tone === 'confirmed'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900',
                  ].join(' ')}
                >
                  <div className="min-w-0 truncate">
                    <span className="font-semibold">Highlighted:</span>{' '}
                    {activeHighlight.quotes.map((q, idx) => (
                      <span key={idx}>
                        {idx > 0 && ' & '}
                        <span className="font-mono text-[11px]">&ldquo;{q}&rdquo;</span>
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveHighlight(null)}
                    className="shrink-0 rounded p-0.5 hover:bg-black/5"
                    aria-label="Clear highlight"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <p className="mt-3 text-[11px] text-slate-500">
                  Select any card on the right (or click an underlined phrase above) to inspect the
                  exact supporting quote.
                </p>
              )}

              {/* Legend */}
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm border border-emerald-500 bg-emerald-200" />
                  Confirmed ({confirmed.length})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm border border-amber-500 bg-amber-200" />
                  Unclear / Risk ({unclear.length})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm border border-rose-400 bg-rose-100" />
                  Missing ({missing.length - answeredMissingCount})
                </span>
              </div>

              {/* Guardrail trust badge */}
              {meta?.guardrailStats && (
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>
                    Quote guardrail verified{' '}
                    <strong className="text-slate-800">
                      {meta.guardrailStats.verified}/{meta.guardrailStats.checked}
                    </strong>{' '}
                    evidence spans verbatim in source text.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Conflict Alert Callout */}
          {conflictCount > 0 && (
            <div className="mt-4 rounded-xl border border-amber-300/80 bg-amber-50/90 p-3.5 text-xs text-amber-900 shadow-subtle">
              <div className="flex items-start gap-2">
                <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    {conflictCount} {conflictCount === 1 ? 'conflict' : 'conflicts'} detected for
                    human review
                  </p>
                  <p className="mt-0.5 text-amber-800/90">
                    Contradictory requirements are grouped under Unclear below. Resolve them with
                    the client before estimating or committing dates.
                  </p>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT PANEL: Filterable Grouped Evidence Cards */}
        <section aria-label="Classified findings" className="min-w-0 lg:col-span-7">
          {/* Filter Pills */}
          <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin sm:flex-wrap sm:overflow-visible sm:pb-0">
            {[
              { id: 'all', label: 'All Findings', count: confirmed.length + unclear.length + missing.length, tone: 'slate' },
              { id: 'confirmed', label: 'Confirmed', count: confirmed.length, tone: 'emerald' },
              { id: 'unclear', label: 'Unclear', count: unclear.length, tone: 'amber' },
              { id: 'missing', label: 'Missing', count: missing.length, tone: 'rose' },
            ].map((pill) => {
              const active = filter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilter(pill.id)}
                  className={[
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition',
                    active
                      ? pill.tone === 'emerald'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : pill.tone === 'amber'
                          ? 'border-amber-500 bg-amber-500 text-white'
                          : pill.tone === 'rose'
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
                  ].join(' ')}
                >
                  <span>{pill.label}</span>
                  <span
                    className={[
                      'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600',
                    ].join(' ')}
                  >
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-6">
            {/* CONFIRMED GROUP */}
            {showConfirmed && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    Confirmed ({confirmed.length})
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Backed by verbatim quotes
                  </span>
                </div>

                {confirmed.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white p-4 text-xs text-slate-500">
                    No explicit requirements remain in Confirmed.
                  </div>
                ) : (
                  confirmed.map((item) => {
                    const isActive = activeHighlight?.itemId === item.id;
                    const isEditing = editingConfirmedId === item.id;

                    return (
                      <article
                        key={item.id}
                        ref={(el) => {
                          cardRefs.current[item.id] = el;
                        }}
                        onClick={() => {
                          if (!isEditing && item.evidence) {
                            selectHighlight(item.id, 'confirmed', [item.evidence], item.category);
                          }
                        }}
                        className={[
                          'group cursor-pointer rounded-xl border bg-white p-4 shadow-subtle transition-all',
                          isActive
                            ? 'border-emerald-500 ring-2 ring-emerald-100 shadow-card'
                            : 'border-slate-200/90 hover:border-emerald-300',
                        ].join(' ')}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="mb-1.5 flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                Confirmed
                              </span>
                              <span className="text-[11px] font-medium text-slate-500">
                                {item.category}
                              </span>
                              {item.source === 'user' && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                                  User added
                                </span>
                              )}
                              {item.isNewFromReply && (
                                <span className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                                  New • Turn {item.addedInTurn || meta?.turnCount || 2}
                                </span>
                              )}
                              {item.source === 'ai-verified' && (
                                <span className="rounded border border-brand-200 bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                                  AI Verified
                                </span>
                              )}
                            </div>

                            {isEditing ? (
                              <div
                                className="mt-2 flex flex-col gap-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="text"
                                  value={editingConfirmedText}
                                  onChange={(e) => setEditingConfirmedText(e.target.value)}
                                  className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                                  autoFocus
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && editingConfirmedText.trim()) {
                                      onUpdateConfirmed(item.id, editingConfirmedText.trim());
                                      setEditingConfirmedId(null);
                                    }
                                    if (e.key === 'Escape') setEditingConfirmedId(null);
                                  }}
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (editingConfirmedText.trim()) {
                                        onUpdateConfirmed(item.id, editingConfirmedText.trim());
                                      }
                                      setEditingConfirmedId(null);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                                  >
                                    <Check className="h-3 w-3" /> Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingConfirmedId(null)}
                                    className="rounded-md px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm font-medium text-slate-900">{item.statement}</p>
                            )}

                            {/* Quoted Evidence Badge */}
                            {item.evidence ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  selectHighlight(item.id, 'confirmed', [item.evidence], item.category);
                                }}
                                className={[
                                  'mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1 text-left font-mono text-[11px] transition',
                                  isActive
                                    ? 'border-emerald-400 bg-emerald-100 text-emerald-950'
                                    : 'border-emerald-200/80 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/70',
                                ].join(' ')}
                              >
                                <Quote className="h-3 w-3 shrink-0 text-emerald-600" />
                                <span className="truncate">&ldquo;{item.evidence}&rdquo;</span>
                              </button>
                            ) : (
                              <span className="mt-2 inline-block text-[11px] italic text-slate-400">
                                Provided by reviewer during session
                              </span>
                            )}
                          </div>

                          <div
                            className="flex shrink-0 items-center gap-1 opacity-80 transition group-hover:opacity-100"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setEditingConfirmedId(item.id);
                                setEditingConfirmedText(item.statement);
                              }}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                              aria-label={`Edit ${item.statement}`}
                              title="Edit statement"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveConfirmed(item.id)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Remove ${item.statement}`}
                              title="Remove item"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            )}

            {/* UNCLEAR GROUP */}
            {showUnclear && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-800">
                    <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
                    Unclear &amp; Conflicts ({unclear.length})
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Click to highlight risky phrases
                  </span>
                </div>

                {unclear.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/30 p-4 text-xs text-emerald-800">
                    No vague adjectives or conflicting constraints were detected in this request.
                  </div>
                ) : (
                  unclear.map((item) => {
                    const isActive = activeHighlight?.itemId === item.id;
                    const quotes = [item.evidence, item.secondary_evidence].filter(Boolean);
                    const isNoteOpen = openNoteId === item.id;

                    return (
                      <article
                        key={item.id}
                        ref={(el) => {
                          cardRefs.current[item.id] = el;
                        }}
                        onClick={() => {
                          if (quotes.length === 0) return;
                          selectHighlight(
                            item.id,
                            'unclear',
                            quotes,
                            item.isConflict ? `Conflict: ${item.phrase}` : item.category
                          );
                        }}
                        className={[
                          'group cursor-pointer rounded-xl border bg-white p-4 shadow-subtle transition-all',
                          isActive
                            ? 'border-amber-500 ring-2 ring-amber-100 shadow-card'
                            : item.isConflict
                              ? 'border-amber-300 bg-amber-50/20 hover:border-amber-400'
                              : 'border-slate-200/90 hover:border-amber-300',
                        ].join(' ')}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="mb-1.5 flex flex-wrap items-center gap-2">
                              <span
                                className={[
                                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold',
                                  item.demotedFromAi
                                    ? 'border-rose-300 bg-rose-100 text-rose-900'
                                    : item.isConflict
                                      ? 'border-orange-300 bg-orange-100 text-orange-900'
                                      : 'border-amber-200 bg-amber-50 text-amber-800',
                                ].join(' ')}
                              >
                                {item.isConflict ? (
                                  <Zap className="h-3 w-3 text-orange-600" />
                                ) : (
                                  <AlertTriangle
                                    className={
                                      item.demotedFromAi
                                        ? 'h-3 w-3 text-rose-600'
                                        : 'h-3 w-3 text-amber-600'
                                    }
                                  />
                                )}
                                {item.demotedFromAi
                                  ? 'Demoted AI Claim'
                                  : item.isConflict
                                    ? 'Conflict'
                                    : 'Unclear'}
                              </span>
                              <span className="text-[11px] font-medium text-slate-500">
                                {item.category}
                              </span>
                              <span
                                className={[
                                  'rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                                  item.severity === 'high'
                                    ? 'bg-rose-50 text-rose-700'
                                    : item.severity === 'medium'
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-slate-100 text-slate-600',
                                ].join(' ')}
                              >
                                {item.severity} risk
                              </span>
                            </div>

                            {item.demotedFromAi ? (
                              <div className="space-y-1">
                                <p className="text-xs font-semibold text-slate-900">{item.phrase}</p>
                                <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10.5px] text-rose-700">
                                  Quote not verified verbatim: &ldquo;{item.claimedQuote}&rdquo;
                                </span>
                              </div>
                            ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {quotes.map((q, idx) => (
                                <React.Fragment key={idx}>
                                  {idx > 0 && (
                                    <span className="text-xs font-semibold text-orange-600">
                                      vs
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      selectHighlight(item.id, 'unclear', quotes, item.category);
                                    }}
                                    className={[
                                      'inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[11px] font-medium transition',
                                      isActive
                                        ? 'border-amber-400 bg-amber-200/80 text-amber-950'
                                        : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100',
                                    ].join(' ')}
                                  >
                                    <Quote className="h-2.5 w-2.5 text-amber-600" />
                                    &ldquo;{q}&rdquo;
                                  </button>
                                </React.Fragment>
                              ))}
                            </div>
                            )}

                            <p className="mt-2 text-xs leading-relaxed text-slate-700">
                              {item.reason}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              <span className="font-medium text-slate-700">Clarify:</span>{' '}
                              {item.clarification}
                            </p>

                            {/* Clarification Note */}
                            {item.note && !isNoteOpen && (
                              <div className="mt-2.5 rounded-lg border border-brand-100 bg-brand-50/60 px-3 py-2 text-xs text-brand-900">
                                <span className="font-semibold">Team note:</span> {item.note}
                              </div>
                            )}

                            {isNoteOpen && (
                              <div
                                className="mt-2.5 space-y-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <textarea
                                  rows={2}
                                  value={noteDraft}
                                  onChange={(e) => setNoteDraft(e.target.value)}
                                  placeholder="Add a quick clarification note for the brief or call…"
                                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                                  autoFocus
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onUpdateUnclearNote(item.id, noteDraft.trim());
                                      setOpenNoteId(null);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
                                  >
                                    <Check className="h-3 w-3" /> Save note
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setOpenNoteId(null)}
                                    className="rounded-md px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>

                          <div
                            className="flex shrink-0 flex-col items-end gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenNoteId(isNoteOpen ? null : item.id);
                                  setNoteDraft(item.note || '');
                                }}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-amber-50 hover:text-amber-700"
                                aria-label="Add clarification note"
                                title="Add clarification note"
                              >
                                <MessageSquarePlus className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveUnclear(item.id)}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                aria-label={`Dismiss unclear item ${item.phrase}`}
                                title="Dismiss flag"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            )}

            {/* MISSING GROUP */}
            {showMissing && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-800">
                    <HelpCircle className="h-4 w-4 text-rose-500" aria-hidden="true" />
                    Missing Decisions ({missing.length})
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Default strictly to &ldquo;{TBC}&rdquo;
                  </span>
                </div>

                {missing.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/30 p-4 text-xs text-emerald-800">
                    All mandatory brief decisions have supporting evidence or user-provided answers.
                  </div>
                ) : (
                  missing.map((item) => {
                    const hasAnswer = Boolean(item.answer && item.answer.trim());
                    const isAnswering = answeringMissingId === item.id;

                    return (
                      <article
                        key={item.id}
                        className={[
                          'rounded-xl border p-4 shadow-subtle transition',
                          hasAnswer
                            ? 'border-emerald-200 bg-emerald-50/25'
                            : 'border-slate-200/90 bg-white hover:border-slate-300',
                        ].join(' ')}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex flex-wrap items-center gap-2">
                              <span
                                className={[
                                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold',
                                  hasAnswer
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-rose-200 bg-rose-50 text-rose-700',
                                ].join(' ')}
                              >
                                {hasAnswer ? (
                                  <>
                                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                    Answer Added
                                  </>
                                ) : (
                                  <>
                                    <HelpCircle className="h-3 w-3 text-rose-500" />
                                    Missing
                                  </>
                                )}
                              </span>
                              <span className="text-sm font-semibold text-slate-900">
                                {item.field}
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                {item.priority} priority
                              </span>
                            </div>

                            <p className="text-xs text-slate-600">{item.why}</p>

                            {hasAnswer && !isAnswering ? (
                              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-emerald-950">
                                <span>
                                  <strong className="text-emerald-700">Confirmed answer:</strong>{' '}
                                  {item.answer}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAnsweringMissingId(item.id);
                                    setMissingDraft(item.answer);
                                  }}
                                  className="text-[11px] font-medium text-emerald-700 hover:underline"
                                >
                                  Edit
                                </button>
                              </div>
                            ) : !isAnswering ? (
                              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10.5px] text-slate-500">
                                  No supporting phrase found
                                </span>
                                <span className="rounded-md bg-slate-100 px-2 py-1 text-[10.5px] font-medium text-slate-700">
                                  Brief value: {TBC}
                                </span>
                              </div>
                            ) : null}

                            {isAnswering && (
                              <div className="mt-3 space-y-2">
                                <input
                                  type="text"
                                  value={missingDraft}
                                  onChange={(e) => setMissingDraft(e.target.value)}
                                  placeholder={`Enter confirmed ${item.field.toLowerCase()} (or leave blank to keep "${TBC}")`}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                                  autoFocus
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      onResolveMissing(item.id, missingDraft.trim());
                                      setAnsweringMissingId(null);
                                    }
                                    if (e.key === 'Escape') setAnsweringMissingId(null);
                                  }}
                                />
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onResolveMissing(item.id, missingDraft.trim());
                                      setAnsweringMissingId(null);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-3 py-1 text-xs font-medium text-white hover:bg-brand-700"
                                  >
                                    <Check className="h-3 w-3" /> Save answer
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onResolveMissing(item.id, '');
                                      setAnsweringMissingId(null);
                                    }}
                                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
                                  >
                                    Keep &ldquo;{TBC}&rdquo;
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setAnsweringMissingId(null)}
                                    className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>

                          {!isAnswering && !hasAnswer && (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setAnsweringMissingId(item.id);
                                  setMissingDraft('');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                              >
                                <Plus className="h-3 w-3" />
                                Add answer
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Bottom step continuation CTA */}
          <div className="mt-8 flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-subtle sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Happy with this evidence breakdown?
              </p>
              <p className="text-[11px] text-slate-500">
                Review and edit your structured Project Brief &amp; traceable Deliverables Checklist.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToBrief}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 sm:py-2"
            >
              <span>Continue to Brief &amp; Checklist</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
