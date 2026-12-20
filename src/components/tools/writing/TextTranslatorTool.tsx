import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Copy,
  Languages,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  chunkTextForTranslation,
  detectLikelyLanguageLocal,
  TRANSLATION_LANGUAGES,
} from '../../../utils/writingEngines';
import {
  callServerWritingAi,
  fetchPublicTranslation,
  fetchWritingServerStatus,
} from '../../../utils/writingAiClient';
import { consumePendingWritingLaunch } from '../../../utils/writingStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

export const TextTranslatorTool: React.FC = () => {
  const { writingDocuments } = useWorkspace();
  const [sourceText, setSourceText] = useState(
    'Clear and respectful communication helps teams collaborate effectively across borders and time zones.'
  );
  const [translatedText, setTranslatedText] = useState('');
  const [autoDetect, setAutoDetect] = useState(true);
  const [sourceCode, setSourceCode] = useState('en');
  const [targetCode, setTargetCode] = useState('fr');
  const [langSearch, setLangSearch] = useState('');

  const [translating, setTranslating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [providerLabel, setProviderLabel] = useState<string>('Ready');
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);

  useEffect(() => {
    fetchWritingServerStatus().then((st) => setGeminiAvailable(st.geminiConfigured));
  }, []);

  useEffect(() => {
    const pending = consumePendingWritingLaunch('text-translator');
    if (pending?.content) {
      setSourceText(pending.content);
    } else if (pending?.documentId) {
      const found = writingDocuments.find((d) => d.id === pending.documentId);
      if (found) setSourceText(found.content);
    }
  }, [writingDocuments]);

  const detected = useMemo(() => detectLikelyLanguageLocal(sourceText), [sourceText]);
  const effectiveSourceCode = autoDetect ? detected.code : sourceCode;

  const filteredLanguages = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return TRANSLATION_LANGUAGES;
    return TRANSLATION_LANGUAGES.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q) ||
        (l.nativeName || '').toLowerCase().includes(q)
    );
  }, [langSearch]);

  const sourceLangMeta = TRANSLATION_LANGUAGES.find((l) => l.code === effectiveSourceCode);
  const targetLangMeta = TRANSLATION_LANGUAGES.find((l) => l.code === targetCode);

  const handleSwap = () => {
    const prevSource = effectiveSourceCode;
    setAutoDetect(false);
    setSourceCode(targetCode);
    setTargetCode(prevSource);
    if (translatedText.trim()) {
      setSourceText(translatedText);
      setTranslatedText(sourceText);
    }
    setErrorMsg(null);
  };

  const handleTranslate = async (preferGemini = false) => {
    if (!sourceText.trim() || translating) return;
    if (effectiveSourceCode === targetCode) {
      setErrorMsg('Source and target languages are the same. Pick a different target language.');
      return;
    }

    setTranslating(true);
    setErrorMsg(null);

    try {
      if (preferGemini && geminiAvailable) {
        const aiRes = await callServerWritingAi<{ translatedText?: string; detectedLanguage?: string }>(
          'translate',
          sourceText,
          {
            sourceLang: autoDetect ? 'Auto-detect' : sourceLangMeta?.name || effectiveSourceCode,
            targetLang: targetLangMeta?.name || targetCode,
          }
        );
        if (aiRes.available && aiRes.result.translatedText) {
          setTranslatedText(aiRes.result.translatedText);
          setProviderLabel(
            `Server Gemini AI (${aiRes.model})${aiRes.result.detectedLanguage ? ` · Detected: ${aiRes.result.detectedLanguage}` : ''}`
          );
          return;
        }
        if (!aiRes.available) {
          setErrorMsg(aiRes.reason);
          return;
        }
      }

      if (!sourceLangMeta?.myMemorySupported || !targetLangMeta?.myMemorySupported) {
        const unsupportedName = !sourceLangMeta?.myMemorySupported
          ? sourceLangMeta?.name
          : targetLangMeta?.name;
        setErrorMsg(
          geminiAvailable
            ? `${unsupportedName} is not supported by the public MyMemory API. Click "Translate with Server AI" to translate ${unsupportedName}.`
            : `${unsupportedName} is not supported by the free public MyMemory translation API and Server AI is not configured. Rather than faking a translation, please select a supported language pair or configure GEMINI_API_KEY on the server.`
        );
        setTranslatedText('');
        setProviderLabel('Unsupported on Public API');
        return;
      }

      const chunks = chunkTextForTranslation(sourceText, 450);
      const res = await fetchPublicTranslation(chunks, effectiveSourceCode, targetCode);
      if (res.ok) {
        setTranslatedText(res.translatedText);
        setProviderLabel(`${res.provider} (${chunks.length} ${chunks.length === 1 ? 'chunk' : 'chunks'})`);
      } else {
        setErrorMsg(res.error);
        setProviderLabel('Translation Unavailable');
      }
    } finally {
      setTranslating(false);
    }
  };

  const handleCopyOutput = async () => {
    if (!translatedText.trim()) return;
    try {
      await navigator.clipboard.writeText(translatedText);
      setCopiedOutput(true);
      window.setTimeout(() => setCopiedOutput(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={langSearch}
              onChange={(e) => setLangSearch(e.target.value)}
              placeholder="Filter 27+ languages (e.g. Swahili, Arabic)..."
              aria-label="Filter translation languages"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDetect}
                onChange={(e) => setAutoDetect(e.target.checked)}
                className="accent-blue-600 h-3.5 w-3.5"
              />
              Auto-detect source ({detected.name}{detected.confident ? '' : ' default'})
            </label>
            <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {providerLabel}
            </span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-11 items-end">
          <label className="md:col-span-5 block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Source Language
            </span>
            <select
              value={effectiveSourceCode}
              disabled={autoDetect}
              onChange={(e) => setSourceCode(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm disabled:opacity-60"
            >
              {filteredLanguages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} {lang.nativeName ? `(${lang.nativeName})` : ''}{!lang.myMemorySupported ? ' [Server AI only]' : ''}
                </option>
              ))}
            </select>
          </label>

          <div className="md:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap languages"
              className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5 hover:border-blue-500 transition"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <label className="md:col-span-5 block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Target Language
            </span>
            <select
              value={targetCode}
              onChange={(e) => setTargetCode(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm"
            >
              {filteredLanguages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} {lang.nativeName ? `(${lang.nativeName})` : ''}{!lang.myMemorySupported ? ' [Server AI only]' : ''}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold">Original Text</span>
              <span className="font-mono tabular-nums">{sourceText.length} chars</span>
            </div>
            <textarea
              rows={9}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste short or long text to translate (automatically chunked across sentences)..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold">Translated Output ({targetLangMeta?.name})</span>
              <button
                type="button"
                disabled={!translatedText.trim()}
                onClick={handleCopyOutput}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold hover:border-blue-500 disabled:opacity-40"
              >
                {copiedOutput ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedOutput ? 'Copied' : 'Copy Translation'}
              </button>
            </div>
            <textarea
              rows={9}
              value={translatedText}
              onChange={(e) => setTranslatedText(e.target.value)}
              placeholder="Click Translate below to run real online translation..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={translating || !sourceText.trim()}
              onClick={() => handleTranslate(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              {translating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}
              {translating ? 'Translating...' : 'Translate Text'}
            </button>

            {geminiAvailable && (
              <button
                type="button"
                disabled={translating || !sourceText.trim()}
                onClick={() => handleTranslate(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-blue-950 border border-blue-500 px-4 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" /> Translate with Server AI
              </button>
            )}
          </div>

          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Online translation uses the free MyMemory API (long texts are chunked cleanly); offline errors are reported directly without fake text.
          </span>
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="text-translator"
        defaultTitle={`Translation (${effectiveSourceCode} to ${targetCode})`}
        defaultFolder="General"
        content={translatedText || sourceText}
        downloadFilename={`translation-${targetCode}.txt`}
        onLoadDraft={(draft) => setSourceText(draft)}
      />
    </div>
  );
};
