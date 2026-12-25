import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Info,
  RotateCcw,
  History,
  Trash2,
  ChevronDown,
  Plus,
  Clock,
  Sparkles,
} from 'lucide-react';
import { formatSavedTimestamp } from '../utils/storage';

export default function Header({
  onOpenHowItWorks,
  onOpenAiSettings,
  aiActive = false,
  onReset,
  hasAnalysis,
  savedBriefs = [],
  activeBriefId = null,
  onLoadBrief,
  onDeleteBrief,
  storageEnabled = true,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-4 py-3 sm:gap-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onReset}
            className="group flex min-w-0 items-center gap-2.5 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-brand-600 sm:gap-3"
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
                <span className="truncate text-base font-bold tracking-tight text-slate-900">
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
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            className="hidden items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 py-1 text-xs font-medium text-emerald-800 xl:inline-flex"
            title={
              storageEnabled
                ? 'Analysis and saved briefs stay strictly in this browser’s localStorage. Nothing ever leaves your device.'
                : 'Local storage unavailable — running in session-only mode. Nothing ever leaves your device.'
            }
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>{storageEnabled ? 'Local-only • Auto-saved' : 'Session-only • Zero assumptions'}</span>
          </div>

          {/* Saved Briefs Switcher */}
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Open saved briefs history"
              className={[
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-subtle transition sm:px-3',
                menuOpen
                  ? 'border-brand-300 bg-brand-50 text-brand-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
              ].join(' ')}
            >
              <History className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span className="hidden sm:inline">Saved Briefs</span>
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 tabular-nums">
                {savedBriefs.length}
              </span>
              <ChevronDown
                className={[
                  'hidden h-3 w-3 text-slate-400 transition-transform sm:inline-block',
                  menuOpen ? 'rotate-180' : '',
                ].join(' ')}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Saved briefs"
                className="fixed left-4 right-4 top-[62px] z-40 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated animate-fade-in sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80"
              >
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Saved Briefs</p>
                    <p className="text-[10.5px] text-slate-500">
                      {storageEnabled
                        ? 'Stored privately in your browser'
                        : 'localStorage blocked in this browser'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onReset();
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-2 py-1 text-[10.5px] font-semibold text-white transition hover:bg-brand-700"
                  >
                    <Plus className="h-3 w-3" />
                    New
                  </button>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 scrollbar-thin">
                  {savedBriefs.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-500">
                      No saved briefs yet. Analyze a request and it will auto-save here.
                    </div>
                  ) : (
                    savedBriefs.map((brief) => {
                      const isActive = brief.id === activeBriefId;
                      const turnCount = brief.analysis?.meta?.turnCount || brief.turnCount || 1;
                      const confirmedCount = brief.analysis?.confirmed?.length || 0;
                      const openMissing = (brief.analysis?.missing || []).filter(
                        (m) => !m.answer?.trim()
                      ).length;

                      return (
                        <div
                          key={brief.id}
                          className={[
                            'flex items-start justify-between gap-2 px-3.5 py-2.5 transition',
                            isActive ? 'bg-brand-50/50' : 'hover:bg-slate-50',
                          ].join(' ')}
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuOpen(false);
                              onLoadBrief(brief.id);
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className={[
                                  'truncate text-xs font-semibold',
                                  isActive ? 'text-brand-800' : 'text-slate-900',
                                ].join(' ')}
                              >
                                {brief.title}
                              </span>
                              {isActive && (
                                <span className="shrink-0 rounded bg-brand-100 px-1 py-0.5 text-[9.5px] font-semibold text-brand-700">
                                  Active
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-2.5 w-2.5" />
                                {formatSavedTimestamp(brief.updatedAt)}
                              </span>
                              <span className="text-emerald-700">{confirmedCount} conf.</span>
                              <span className="text-rose-700">{openMissing} gap{openMissing === 1 ? '' : 's'}</span>
                              {turnCount > 1 && (
                                <span className="rounded bg-indigo-50 px-1 text-[9.5px] font-semibold text-indigo-700">
                                  {turnCount} turns
                                </span>
                              )}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteBrief(brief.id);
                            }}
                            className="mt-0.5 shrink-0 rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            aria-label={`Delete saved brief ${brief.title}`}
                            title="Delete saved brief"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenAiSettings}
            className={[
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-subtle transition sm:px-3',
              aiActive
                ? 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100/70'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
            ].join(' ')}
            aria-label="Configure optional AI Assist mode"
            title={
              aiActive
                ? 'Hybrid AI Assist is ON (guarded by Quote Verification)'
                : 'Optional AI Assist is OFF (running offline deterministic rules)'
            }
          >
            <span
              className={[
                'h-1.5 w-1.5 rounded-full',
                aiActive ? 'bg-emerald-500' : 'bg-slate-300',
              ].join(' ')}
              aria-hidden="true"
            />
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
            <span className="hidden md:inline">AI Assist</span>
          </button>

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
              <span className="hidden md:inline">New Request</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile privacy pill strip */}
      <div className="flex items-center justify-center border-t border-slate-100 bg-emerald-50/50 px-4 py-1 text-[11px] font-medium text-emerald-800 xl:hidden">
        <ShieldCheck className="mr-1.5 h-3 w-3 text-emerald-600" aria-hidden="true" />
        {storageEnabled
          ? 'Local browser only • Auto-saved • Never leaves this device'
          : 'Session-only • Zero assumptions • Never leaves this device'}
      </div>
    </header>
  );
}
