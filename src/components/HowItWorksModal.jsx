import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  Cpu,
  Quote,
  UserCheck,
  ChevronDown,
  Lock,
  Sparkles,
  Wrench,
} from 'lucide-react';

const SECTIONS = [
  {
    id: 'engine',
    icon: Cpu,
    title: 'Deterministic Rule-Based Engine (Zero API Errors)',
    body: 'ClarityFlow extracts deliverables, scope sizes, features, deadlines, budgets, owners, subjective adjectives, and conflicting constraints using curated regex & phrase rules inside src/utils/analyzer.js. It runs instantaneously offline with reproducible results and zero hallucination risk.',
  },
  {
    id: 'guardrail',
    icon: Quote,
    title: 'Quote Verification Guardrail',
    body: 'Before any Confirmed or Unclear card is rendered, a verification guardrail confirms its evidence string exists verbatim (case-insensitive substring match) inside the pasted original request. Any unverified quote is automatically rejected and cannot appear in the UI.',
  },
  {
    id: 'human',
    icon: UserCheck,
    title: 'Zero Assumptions & Human-in-the-Loop Editing',
    body: 'Unanswered decisions (page count, features, deadline, budget, content owner, approver, acceptance criteria) are never guessed — they stay visibly labeled "To be confirmed". You stay in control to edit, remove, clarify, or answer any finding before copying the brief or client questions.',
  },
  {
    id: 'privacy',
    icon: Lock,
    title: 'Session-Only Privacy',
    body: 'All parsing and editing happens strictly in local React state inside your browser. There is no backend, no database, and no external telemetry. Refreshing or closing the tab clears the session.',
  },
  {
    id: 'extensible',
    icon: Sparkles,
    title: 'Optional Gemini API Extension Point',
    body: 'The analyzer module exposes an isolated adapter hook (analyzeWithOptionalGemini) that enforces the exact same output schema and Quote Verification Guardrail if a team chooses to connect a server-side LLM proxy later.',
  },
];

export default function HowItWorksModal({ isOpen, onClose, guardrailStats }) {
  const [openId, setOpenId] = useState('engine');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="how-it-works-title" className="text-base font-semibold text-slate-900">
                How It Works &amp; Responsible Design
              </h2>
              <p className="text-xs text-slate-500">
                Transparent, evidence-first client brief generation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[64vh] overflow-y-auto px-6 py-4 scrollbar-thin">
          {guardrailStats && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-900">
              <div className="flex items-center gap-2 font-medium">
                <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Live Quote Guardrail Report (Current Session)
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px]">
                <span>Checked: {guardrailStats.checked}</span>
                <span className="font-semibold text-emerald-700">
                  Verified: {guardrailStats.verified}
                </span>
                <span className="text-slate-600">Rejected: {guardrailStats.rejected}</span>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const isExpanded = openId === sec.id;
              return (
                <div
                  key={sec.id}
                  className="overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/40"
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(isExpanded ? null : sec.id)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-medium text-slate-800">
                      <Icon className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                      {sec.title}
                    </span>
                    <ChevronDown
                      className={[
                        'h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200',
                        isExpanded ? 'rotate-180' : '',
                      ].join(' ')}
                    />
                  </button>
                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-white px-4 py-3 text-xs leading-relaxed text-slate-600">
                      {sec.body}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Subtle Tools & AI Disclosure */}
          <div className="mt-4 rounded-xl border border-slate-200/70 bg-slate-50/70 px-4 py-3 text-[11px] leading-relaxed text-slate-500">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
              <Wrench className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Tools &amp; AI Disclosure</span>
            </div>
            <p>
              Built with <strong className="font-medium text-slate-700">React</strong>,{' '}
              <strong className="font-medium text-slate-700">Vite</strong>,{' '}
              <strong className="font-medium text-slate-700">Tailwind CSS</strong>, and{' '}
              <strong className="font-medium text-slate-700">Lucide React</strong>. AI coding
              assistance was used to help scaffold and refine the application source code, while{' '}
              <strong className="font-medium text-slate-700">
                no AI or external API calls run during analysis
              </strong>{' '}
              — every finding is produced locally by deterministic rules and checked verbatim by the
              Quote Verification Guardrail.
            </p>
          </div>
        </div>

        <div className="flex flex-col items-stretch justify-between gap-2.5 border-t border-slate-100 bg-slate-50/70 px-6 py-3 sm:flex-row sm:items-center">
          <span className="text-[11px] text-slate-500">
            ClarityFlow never invents budgets, dates, pages, features, or owners.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
