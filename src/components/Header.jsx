import React from 'react';
import { ShieldCheck, Info, RotateCcw } from 'lucide-react';

export default function Header({ onOpenHowItWorks, onReset, hasAnalysis }) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onReset}
            className="group flex items-center gap-3 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-brand-600"
            aria-label="ClarityFlow home"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm ring-1 ring-brand-700/20 transition-transform group-hover:scale-[1.03]">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="11" height="3.2" rx="1.6" fill="currentColor" fillOpacity="0.95" />
                <rect x="3" y="10.4" width="18" height="3.2" rx="1.6" fill="currentColor" fillOpacity="0.65" />
                <rect x="3" y="16.8" width="8" height="3.2" rx="1.6" fill="currentColor" fillOpacity="0.95" />
                <circle cx="17.5" cy="18.4" r="3.1" fill="#6EE7B7" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900">
                  ClarityFlow
                </span>
                <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-500 sm:inline-flex">
                  Evidence-First
                </span>
              </span>
              <span className="block truncate text-xs text-slate-500">
                Clarity before code. Alignment before delivery.
              </span>
            </span>
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <div
            className="hidden items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 py-1 text-xs font-medium text-emerald-800 md:inline-flex"
            title="All analysis runs locally in your browser session. Pasted client requests never leave this device."
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>Session-only • Zero assumptions</span>
          </div>

          <button
            type="button"
            onClick={onOpenHowItWorks}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-subtle transition hover:border-slate-300 hover:bg-slate-50 sm:px-3"
            aria-label="How It Works and Responsible Design"
          >
            <Info className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span className="hidden sm:inline">How It Works</span>
          </button>

          {hasAnalysis && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-subtle transition hover:border-slate-300 hover:bg-slate-50"
              aria-label="Start new request"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span className="hidden sm:inline">New Request</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile privacy pill strip */}
      <div className="flex items-center justify-center border-t border-slate-100 bg-emerald-50/50 px-4 py-1 text-[11px] font-medium text-emerald-800 md:hidden">
        <ShieldCheck className="mr-1.5 h-3 w-3 text-emerald-600" aria-hidden="true" />
        Session-only • Zero assumptions • Never leaves your browser
      </div>
    </header>
  );
}
