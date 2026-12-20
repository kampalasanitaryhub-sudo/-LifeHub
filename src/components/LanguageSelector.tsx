import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Globe, RotateCcw, Search, X } from 'lucide-react';
import {
  LANGUAGES,
  getLanguageOption,
  type LanguageCode,
  type LanguageOption,
} from '../i18n/translations';
import { useWorkspace } from '../context/WorkspaceContext';

interface LanguageSelectorProps {
  variant?: 'panel' | 'modal';
  open?: boolean;
  onClose?: () => void;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  variant = 'panel',
  open = true,
  onClose,
}) => {
  const { language, setLanguage, t } = useWorkspace();
  const [query, setQuery] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const currentOption = useMemo(() => getLanguageOption(language), [language]);

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (opt) =>
        opt.englishName.toLowerCase().includes(q) ||
        opt.nativeName.toLowerCase().includes(q) ||
        opt.code.toLowerCase().includes(q) ||
        opt.label.toLowerCase().includes(q) ||
        opt.region.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    if (variant !== 'modal' || !open) return;
    setQuery('');
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [variant, open, onClose]);

  useEffect(() => {
    if (!statusNotice) return;
    const timer = window.setTimeout(() => setStatusNotice(null), 2400);
    return () => window.clearTimeout(timer);
  }, [statusNotice]);

  if (variant === 'modal' && !open) return null;

  const handleSelectLanguage = (opt: LanguageOption) => {
    setLanguage(opt.code as LanguageCode);
    setStatusNotice(`${opt.nativeName} · ${opt.englishName}`);
    if (variant === 'modal') {
      onClose?.();
    }
  };

  const handleClearSelection = () => {
    if (query.trim()) {
      setQuery('');
    }
    if (language !== 'en') {
      setLanguage('en');
      setStatusNotice(t.resetToEnglishBtn);
    }
  };

  const content = (
    <div className="space-y-4">
      {/* Header & Current Language Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-blue-200/80 dark:border-[#2878FF]/30 bg-blue-50/70 dark:bg-[#102442]/80 p-3.5 sm:p-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-[#081426] border border-blue-200 dark:border-[#2878FF]/35 text-2xl shadow-sm">
            <span aria-hidden="true">{currentOption.flag}</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#2878FF] dark:text-[#7EB2FF]">
                {t.currentLanguageLabel}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                <Check className="h-3 w-3" /> {t.languageSelectedBadge}
              </span>
              {currentOption.dir === 'rtl' && (
                <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-violet-700 dark:text-violet-300">
                  RTL
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-baseline gap-2 flex-wrap">
              <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                {currentOption.nativeName}
              </span>
              {currentOption.nativeName !== currentOption.englishName && (
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  ({currentOption.englishName})
                </span>
              )}
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {currentOption.label}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClearSelection}
          disabled={language === 'en' && !query.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081426] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-300 disabled:opacity-45 disabled:cursor-not-allowed transition shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{t.clearSelectionBtn}</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400" />
        <input
          ref={searchInputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.languageSearchPlaceholder}
          aria-label={t.languageSearchPlaceholder}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081426] ps-10 pe-10 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2878FF] focus:outline-none focus:ring-2 focus:ring-[#2878FF]/20 transition"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={t.commonClear}
            className="absolute end-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Status feedback */}
      {statusNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>
            {t.languageSavedMsg} ({statusNotice})
          </span>
        </div>
      )}

      {/* Languages List / Grid */}
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
        <span>{t.allLanguagesHeading}</span>
        <span className="font-mono">
          {filteredLanguages.length}/{LANGUAGES.length}
        </span>
      </div>

      {filteredLanguages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center space-y-3">
          <Globe className="h-7 w-7 mx-auto text-slate-400" />
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.noLanguagesMatch}</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2878FF] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
          >
            <X className="h-3.5 w-3.5" /> {t.commonClear}
          </button>
        </div>
      ) : (
        <div
          className={`grid gap-2.5 ${
            variant === 'modal'
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-h-[55vh] overflow-y-auto pe-1'
              : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
          }`}
        >
          {filteredLanguages.map((opt) => {
            const isActive = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => handleSelectLanguage(opt)}
                aria-pressed={isActive}
                data-language-code={opt.code}
                className={`group flex items-center justify-between gap-2.5 rounded-xl border p-3 text-start transition ${
                  isActive
                    ? 'border-[#2878FF] bg-blue-50/90 dark:bg-[#172C49] shadow-sm ring-1 ring-[#2878FF]/40'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1E36]/75 hover:border-blue-400 dark:hover:border-[#2878FF]/50 hover:bg-slate-50 dark:hover:bg-[#102442]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-[#081426] border border-slate-200/80 dark:border-slate-700/70 text-lg"
                  >
                    {opt.flag}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-sm font-bold truncate ${
                          isActive
                            ? 'text-[#2878FF] dark:text-white'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {opt.nativeName}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {opt.englishName}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="rounded-md bg-slate-100 dark:bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    {opt.label}
                  </span>
                  {isActive && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2878FF] text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  if (variant === 'panel') {
    return content;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-selector-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#0B192E] p-4 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-white">
              <Globe className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="language-selector-modal-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white truncate"
              >
                {t.languageModalTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {t.languageModalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commonClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {content}
      </div>
    </div>
  );
};
