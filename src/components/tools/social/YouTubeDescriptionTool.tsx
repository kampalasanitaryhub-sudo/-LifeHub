import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  FileDown,
  FileText,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import {
  evaluatePlatformLimit,
  generateYouTubeDescription,
} from '../../../utils/socialEngines';
import { callServerSocialAi, fetchSocialServerStatus } from '../../../utils/socialAiClient';
import { downloadSocialPdf, downloadSocialTextFile } from '../../../utils/socialStorage';

export const YouTubeDescriptionTool: React.FC = () => {
  const { saveSocialWorkspaceItem } = useWorkspace();
  const { notify } = useNotifications();

  const [videoTitle, setVideoTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [channelName, setChannelName] = useState('');
  const [timestamps, setTimestamps] = useState(
    '00:00 Introduction\n01:10 Main Walkthrough\n04:25 Key Tips & Wrap-Up'
  );
  const [links, setLinks] = useState('');
  const [cta, setCta] = useState('Subscribe for weekly practical guides and drop your questions in the comments!');
  const [mode, setMode] = useState<'short' | 'detailed'>('detailed');

  const [descriptionText, setDescriptionText] = useState('');
  const [engineSource, setEngineSource] = useState<'template' | 'ai'>('template');
  const [copied, setCopied] = useState(false);
  const [geminiReady, setGeminiReady] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    fetchSocialServerStatus().then((s) => setGeminiReady(s.geminiConfigured));
  }, []);

  const buildLocal = (selectedMode = mode) => {
    const out = generateYouTubeDescription({
      title: videoTitle || 'How to Plan a Weekly Creator Workflow in 20 Minutes',
      topic:
        topic ||
        'A practical step-by-step walkthrough covering ideation, scripting, batching, and publishing consistently.',
      channelName,
      timestamps,
      links,
      cta,
      mode: selectedMode,
    });
    setDescriptionText(out);
    setEngineSource('template');
  };

  useEffect(() => {
    buildLocal('detailed');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAiBuild = async () => {
    if (!videoTitle.trim() && !topic.trim()) {
      notify({
        title: 'Enter title or topic',
        message: 'Provide a video title or topic summary before calling AI.',
        type: 'warning',
      });
      return;
    }
    setAiBusy(true);
    const res = await callServerSocialAi<{ description: string }>(
      'youtube-description',
      topic || videoTitle,
      { title: videoTitle, channelName, timestamps, links, cta, mode }
    );
    setAiBusy(false);

    if (!res.available) {
      notify({ title: 'Built-In Formatter Active', message: res.reason, type: 'info' });
      buildLocal(mode);
      return;
    }

    if (res.result.description?.trim()) {
      setDescriptionText(res.result.description.trim().slice(0, 5000));
      setEngineSource('ai');
    } else {
      buildLocal(mode);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(descriptionText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleSave = async () => {
    await saveSocialWorkspaceItem({
      kind: 'youtube-description',
      platform: 'YouTube',
      toolId: 'youtube-description-generator',
      title: videoTitle.trim() ? `YT: ${videoTitle.trim().slice(0, 75)}` : 'YouTube Description',
      folder: 'YouTube',
      content: descriptionText,
      tags: ['youtube', mode],
      favorite: false,
    });
    notify({
      title: 'Description saved',
      message: 'Saved to Shared Social Workspace under YouTube.',
      type: 'success',
    });
  };

  const handleDownloadTxt = () => {
    const slug = (videoTitle || 'youtube-description').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    downloadSocialTextFile(descriptionText, `${slug || 'youtube-description'}.txt`);
  };

  const handleDownloadPdf = async () => {
    const slug = (videoTitle || 'youtube-description').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    await downloadSocialPdf(
      videoTitle || 'YouTube Video Description',
      descriptionText,
      `${slug || 'youtube-description'}.pdf`,
      channelName ? `Channel: ${channelName} | Mode: ${mode}` : `Mode: ${mode}`
    );
  };

  const limit = evaluatePlatformLimit(descriptionText, 'youtubeDescription');

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Video Title
          </label>
          <input
            type="text"
            value={videoTitle}
            onChange={(e) => setVideoTitle(e.target.value)}
            maxLength={100}
            placeholder="e.g. 5 Lighting Setups for Crisp Home Videos"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Channel Name (Optional)
            </label>
            <input
              type="text"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              placeholder="e.g. Studio Notes"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Description Version
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(['short', 'detailed'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m);
                    buildLocal(m);
                  }}
                  className={`rounded-xl py-2 text-xs font-semibold capitalize transition ${
                    mode === m
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Topic & Key Points Covered
          </label>
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            rows={3}
            placeholder="Summarize what viewers will learn in this video..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Timestamps / Chapters
          </label>
          <textarea
            value={timestamps}
            onChange={(e) => setTimestamps(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Important Links (Optional)
          </label>
          <textarea
            value={links}
            onChange={(e) => setLinks(e.target.value)}
            rows={2}
            placeholder={'Website: https://example.com\nChecklist PDF: https://example.com/guide'}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Call to Action (CTA)
          </label>
          <input
            type="text"
            value={cta}
            onChange={(e) => setCta(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => buildLocal(mode)}
            className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
          >
            Generate Description
          </button>
          {geminiReady && (
            <button
              type="button"
              disabled={aiBusy}
              onClick={handleAiBuild}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiBusy ? 'Writing...' : 'AI Enhance'}
            </button>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Formatted YouTube Description
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Engine: {engineSource === 'ai' ? 'Gemini AI' : 'Built-In Structured Formatter'} · Edit freely below
            </p>
          </div>
          <span
            className={`text-xs font-mono tabular-nums font-semibold ${
              limit.overLimit ? 'text-rose-500' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {limit.length} / {limit.maxChars} chars
          </span>
        </div>

        <textarea
          value={descriptionText}
          onChange={(e) => setDescriptionText(e.target.value)}
          rows={18}
          className="flex-1 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs sm:text-sm text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600"
        />

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy Description
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            Save to Workspace
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
          >
            <FileText className="h-3.5 w-3.5" /> .TXT
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
          >
            <FileDown className="h-3.5 w-3.5" /> PDF
          </button>
        </div>
      </div>
    </div>
  );
};
