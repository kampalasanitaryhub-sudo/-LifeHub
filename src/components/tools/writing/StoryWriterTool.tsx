import React, { useEffect, useState } from 'react';
import { Feather, FileDown, PlusCircle, RefreshCw, Sparkles } from 'lucide-react';
import type { StoryGenre, StoryLength, StoryStyle } from '../../../types/writing';
import { continueStoryLocal, generateStoryLocal } from '../../../utils/writingEngines';
import { consumePendingWritingLaunch, downloadWritingPdf } from '../../../utils/writingStorage';
import { callServerWritingAi, fetchWritingServerStatus } from '../../../utils/writingAiClient';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

const GENRES: Array<{ id: StoryGenre; label: string }> = [
  { id: 'romance', label: 'Romance' },
  { id: 'adventure', label: 'Adventure' },
  { id: 'mystery', label: 'Mystery' },
  { id: 'fantasy', label: 'Fantasy' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'drama', label: 'Drama' },
  { id: 'horror', label: 'Horror' },
  { id: 'inspirational', label: 'Inspirational' },
];

const LENGTHS: Array<{ id: StoryLength; label: string }> = [
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'long', label: 'Long (3 Chapters)' },
];

const STORY_STYLES: StoryStyle[] = [
  'First Person Intimate',
  'Third Person Literary',
  'Cinematic Present',
  'Storybook Warm',
  'Fast-Paced Thriller',
];

export const StoryWriterTool: React.FC = () => {
  const { writingDocuments } = useWorkspace();
  const [idea, setIdea] = useState('discovering a handwritten letter inside an old library book');
  const [protagonist, setProtagonist] = useState('Maya');
  const [genre, setGenre] = useState<StoryGenre>('mystery');
  const [length, setLength] = useState<StoryLength>('medium');
  const [style, setStyle] = useState<StoryStyle>('Third Person Literary');

  const [outline, setOutline] = useState('');
  const [story, setStory] = useState('');
  const [engineUsed, setEngineUsed] = useState<'Built-in Narrative Engine' | 'Server Gemini AI'>(
    'Built-in Narrative Engine'
  );
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const skipInitialStoryBuildRef = React.useRef(false);

  useEffect(() => {
    fetchWritingServerStatus().then((st) => setGeminiAvailable(st.geminiConfigured));
  }, []);

  useEffect(() => {
    const pending = consumePendingWritingLaunch('story-writer');
    if (pending?.content) {
      skipInitialStoryBuildRef.current = true;
      setStory(pending.content);
      setNotice('Loaded draft prepared by LifeHub AI.');
      return;
    }
    if (pending?.documentId) {
      const found = writingDocuments.find((d) => d.id === pending.documentId);
      if (found) {
        skipInitialStoryBuildRef.current = true;
        setStory(found.content);
      }
    }
  }, [writingDocuments]);

  const handleGenerateLocal = () => {
    const generated = generateStoryLocal({ idea, genre, length, style, protagonist });
    setOutline(generated.outline);
    setStory(generated.story);
    setEngineUsed('Built-in Narrative Engine');
    setNotice(null);
  };

  useEffect(() => {
    if (skipInitialStoryBuildRef.current) {
      skipInitialStoryBuildRef.current = false;
      return;
    }
    handleGenerateLocal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerateAi = async () => {
    if (aiBusy) return;
    setAiBusy(true);
    setNotice(null);
    try {
      const res = await callServerWritingAi<{ outline?: string; storyText?: string }>('story', idea, {
        genre,
        length,
        style,
        protagonist,
      });
      if (res.available && res.result.storyText) {
        setOutline(res.result.outline || outline);
        setStory(res.result.storyText);
        setEngineUsed('Server Gemini AI');
        setNotice(`Generated using ${res.model}.`);
      } else if (!res.available) {
        setNotice(res.reason);
      }
    } finally {
      setAiBusy(false);
    }
  };

  const handleContinueStory = () => {
    setStory((prev) => continueStoryLocal(prev, genre, protagonist || 'Maya'));
  };

  const handleRewriteStyle = () => {
    // Re-render current plot premise in selected voice/length cleanly
    const updated = generateStoryLocal({ idea, genre, length, style, protagonist });
    setOutline(updated.outline);
    setStory(updated.story);
    setEngineUsed('Built-in Narrative Engine');
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Story Controls */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
              <Feather className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Story Blueprint
            </span>
            <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {engineUsed}
            </span>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Story Idea / Premise
            </span>
            <textarea
              rows={3}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Describe the core premise, setting, or turning point..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Main Character Name
            </span>
            <input
              type="text"
              value={protagonist}
              onChange={(e) => setProtagonist(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Genre (8 Styles)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {GENRES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGenre(g.id)}
                  className={`rounded-xl border py-1.5 text-xs font-semibold transition ${
                    genre === g.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Story Length
              </span>
              <select
                value={length}
                onChange={(e) => setLength(e.target.value as StoryLength)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              >
                {LENGTHS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Narrative Style
              </span>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value as StoryStyle)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              >
                {STORY_STYLES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleGenerateLocal}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <RefreshCw className="h-4 w-4" /> Generate Outline & Story
            </button>

            {geminiAvailable && (
              <button
                type="button"
                disabled={aiBusy}
                onClick={handleGenerateAi}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-blue-950 border border-blue-500 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {aiBusy ? 'Composing with AI...' : 'Generate Creative Draft with Server AI'}
              </button>
            )}
          </div>

          {notice && (
            <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 p-2.5 text-xs text-blue-800 dark:text-blue-200">
              {notice}
            </div>
          )}
        </div>

        {/* Outline + Story Editor */}
        <div className="lg:col-span-7 space-y-4">
          {outline && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Story Outline
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {outline}
              </pre>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Editable Story Draft
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleContinueStory}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Continue Story
                </button>
                <button
                  type="button"
                  onClick={handleRewriteStyle}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
                >
                  Apply Style / Length
                </button>
                <button
                  type="button"
                  disabled={!story.trim()}
                  onClick={() =>
                    downloadWritingPdf(
                      `${protagonist || 'Story'} — ${genre.toUpperCase()}`,
                      `${outline ? `${outline}\n\n---\n\n` : ''}${story}`,
                      `lifehub-story-${genre}.pdf`,
                      `${style} · ${length}`
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                >
                  <FileDown className="h-3.5 w-3.5" /> Download PDF
                </button>
              </div>
            </div>

            <textarea
              rows={15}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="story-writer"
        defaultTitle={`Story (${genre}): ${protagonist || 'Draft'}`}
        defaultFolder="Stories & Creative"
        content={story}
        downloadFilename={`story-${genre}.txt`}
        onLoadDraft={(saved) => setStory(saved)}
      />
    </div>
  );
};
