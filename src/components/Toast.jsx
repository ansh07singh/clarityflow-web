import React from 'react';
import { CheckCircle2, X, Copy } from 'lucide-react';

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  return (
    <div
      className="no-print fixed bottom-5 right-5 z-50 w-[min(92vw,420px)] rounded-xl border border-slate-200 bg-slate-900 p-4 text-white shadow-elevated animate-slide-up"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">{toast.title}</p>
            {toast.preview && (
              <div className="mt-2 max-h-32 overflow-y-auto rounded-lg border border-slate-700/80 bg-slate-800/80 p-2.5 font-mono text-[10.5px] leading-relaxed text-slate-200 scrollbar-thin">
                <div className="mb-1 flex items-center gap-1 text-[9.5px] uppercase tracking-wider text-slate-400">
                  <Copy className="h-2.5 w-2.5" aria-hidden="true" />
                  Exact copied text
                </div>
                <pre className="whitespace-pre-wrap break-words font-mono">{toast.preview}</pre>
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
