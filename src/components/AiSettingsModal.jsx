import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  Trash2,
  Check,
} from 'lucide-react';

export default function AiSettingsModal({
  isOpen,
  onClose,
  settings,
  onSave,
  onClearKey,
  storageEnabled = true,
}) {
  const [enabled, setEnabled] = useState(Boolean(settings?.enabled));
  const [provider, setProvider] = useState(settings?.provider || 'gemini');
  const [apiKey, setApiKey] = useState(settings?.apiKey || '');
  const [model, setModel] = useState(settings?.model || '');
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setEnabled(Boolean(settings?.enabled));
    setProvider(settings?.provider || 'gemini');
    setApiKey(settings?.apiKey || '');
    setModel(settings?.model || '');
    setShowKey(false);
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const defaultModel = provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.0-flash';
  const hasKey = apiKey.trim().length > 0;

  const handleSave = (e) => {
    e.preventDefault();
    onSave({
      enabled: enabled && hasKey,
      provider,
      apiKey: apiKey.trim(),
      model: model.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-settings-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated animate-slide-up"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="ai-settings-title" className="text-base font-semibold text-slate-900">
                AI Assist Settings (Optional)
              </h2>
              <p className="text-xs text-slate-500">
                Hybrid NLP + your own API key, always guarded by quote verification
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close AI settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          {/* Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">Enable Hybrid AI Assist</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                When off, ClarityFlow runs 100% offline using deterministic rules.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => setEnabled((prev) => !prev)}
              className={[
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                enabled ? 'bg-brand-600' : 'bg-slate-300',
              ].join(' ')}
            >
              <span
                className={[
                  'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                  enabled ? 'translate-x-5' : 'translate-x-0',
                ].join(' ')}
              />
            </button>
          </div>

          {/* Provider */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Provider</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'gemini', label: 'Google Gemini', hint: 'gemini-2.0-flash' },
                { id: 'openai', label: 'OpenAI', hint: 'gpt-4o-mini' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProvider(opt.id)}
                  className={[
                    'rounded-xl border px-3 py-2.5 text-left transition',
                    provider === opt.id
                      ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-200'
                      : 'border-slate-200 bg-white hover:bg-slate-50',
                  ].join(' ')}
                >
                  <p className="text-xs font-semibold text-slate-900">{opt.label}</p>
                  <p className="font-mono text-[10px] text-slate-500">{opt.hint}</p>
                </button>
              ))}
            </div>
          </div>

          {/* API Key */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="ai-api-key-input" className="text-xs font-semibold text-slate-700">
                Your API Key
              </label>
              {hasKey && (
                <button
                  type="button"
                  onClick={() => {
                    setApiKey('');
                    setEnabled(false);
                    onClearKey();
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:underline"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear key
                </button>
              )}
            </div>
            <div className="relative flex items-center">
              <KeyRound className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                id="ai-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                autoComplete="off"
                spellCheck="false"
                placeholder={provider === 'openai' ? 'sk-...' : 'AIza...'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-10 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute right-2.5 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            {enabled && !hasKey && (
              <p className="text-[11px] text-amber-700">
                Enter an API key to activate AI Assist; without one, ClarityFlow stays offline.
              </p>
            )}
          </div>

          {/* Optional Model Override */}
          <div className="space-y-1.5">
            <label htmlFor="ai-model-input" className="text-xs font-semibold text-slate-700">
              Model Override <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="ai-model-input"
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={defaultModel}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100"
            />
          </div>

          {/* Guardrail & Privacy Note */}
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-3 text-[11px] leading-relaxed text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Key Privacy &amp; Quote Guardrail</p>
              <p className="mt-0.5 text-emerald-800/90">
                {storageEnabled
                  ? 'Your API key is stored only in this browser’s localStorage — never hardcoded, saved in briefs, or exported.'
                  : 'localStorage is unavailable; your key will stay in memory only for this tab.'}{' '}
                Every AI-extracted claim is checked verbatim against the original text; any
                unverified claim is automatically <strong>demoted</strong> to Unclear for review.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            <Check className="h-3.5 w-3.5" />
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
