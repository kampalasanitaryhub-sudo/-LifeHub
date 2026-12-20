import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Globe,
  Info,
  RotateCcw,
} from 'lucide-react';
import type { MetaTagInput } from '../../../types/developer';
import {
  evaluateMetaRecommendations,
  generateMetaTagsHtml,
} from '../../../utils/developerEngines';
import { downloadDeveloperTextFile } from '../../../utils/developerStorage';
import { SyntaxCodeViewer } from './CodeEditorPanel';

const DEFAULT_META: MetaTagInput = {
  title: 'Acme Studio — Modern Web Tools & Guides',
  description:
    'Practical guides, templates, and browser utilities built to help teams ship faster with reliable web standards.',
  url: 'https://example.com/',
  author: 'Acme Studio',
  keywords: 'web tools, developer utilities, responsive templates',
  themeColor: '#0f172a',
  imageUrl: 'https://example.com/social-preview.png',
  siteName: 'Acme Studio',
  ogType: 'website',
  twitterCard: 'summary_large_image',
  robots: 'index, follow',
  locale: 'en_US',
};

export const MetaTagGeneratorTool: React.FC = () => {
  const [form, setForm] = useState<MetaTagInput>(DEFAULT_META);
  const [copied, setCopied] = useState(false);

  const generatedHtml = useMemo(() => generateMetaTagsHtml(form), [form]);
  const recommendations = useMemo(() => evaluateMetaRecommendations(form), [form]);

  const update = <K extends keyof MetaTagInput>(key: K, value: MetaTagInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedHtml);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked fallback is user selection
    }
  };

  let previewHost = 'example.com';
  try {
    if (form.url.trim()) previewHost = new URL(form.url.trim()).hostname;
  } catch {
    previewHost = form.url.trim() || 'example.com';
  }

  return (
    <div className="space-y-6">
      {/* Honest SEO Expectation Banner */}
      <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-4 flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300">
        <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-slate-900 dark:text-slate-100">
            Important SEO note:
          </span>{' '}
          Well-structured meta and Open Graph tags help search engines understand page context and improve link share previews, but adding meta tags alone does{' '}
          <strong className="font-semibold">not guarantee search engine rankings</strong>. Rankings also depend on content quality, page speed, accessibility, and domain trust.
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Inputs */}
        <section className="lg:col-span-6 min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Website Metadata Fields
            </h2>
            <button
              type="button"
              onClick={() => setForm(DEFAULT_META)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block">
              <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                <span>Website Title</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {form.title.trim().length} / 60
                </span>
              </div>
              <input
                type="text"
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
                placeholder="Page title (50–60 characters ideal)"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block">
              <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                <span>Website Description</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {form.description.trim().length} / 160
                </span>
              </div>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
                placeholder="Concise summary of the page (120–160 characters ideal)"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Website URL (Canonical)
                </span>
                <input
                  type="url"
                  value={form.url}
                  onChange={(e) => update('url', e.target.value)}
                  placeholder="https://example.com/"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Author
                </span>
                <input
                  type="text"
                  value={form.author}
                  onChange={(e) => update('author', e.target.value)}
                  placeholder="Author or organization name"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <label className="block">
              <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Keywords (comma-separated)
              </span>
              <input
                type="text"
                value={form.keywords}
                onChange={(e) => update('keywords', e.target.value)}
                placeholder="keyword one, keyword two, keyword three"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Social Sharing Image URL (og:image)
                </span>
                <input
                  type="url"
                  value={form.imageUrl}
                  onChange={(e) => update('imageUrl', e.target.value)}
                  placeholder="https://example.com/og-image.png"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Theme Colour
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9a-f]{6}$/i.test(form.themeColor) ? form.themeColor : '#0f172a'}
                    onChange={(e) => update('themeColor', e.target.value)}
                    className="h-9 w-11 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent p-0.5 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={form.themeColor}
                    onChange={(e) => update('themeColor', e.target.value)}
                    className="flex-1 min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Open Graph Site Name
                </span>
                <input
                  type="text"
                  value={form.siteName}
                  onChange={(e) => update('siteName', e.target.value)}
                  placeholder="Brand or Site Name"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  og:type
                </span>
                <select
                  value={form.ogType}
                  onChange={(e) => update('ogType', e.target.value as MetaTagInput['ogType'])}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                >
                  <option value="website">website</option>
                  <option value="article">article</option>
                  <option value="product">product</option>
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Twitter / X Card
                </span>
                <select
                  value={form.twitterCard}
                  onChange={(e) =>
                    update('twitterCard', e.target.value as MetaTagInput['twitterCard'])
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                >
                  <option value="summary_large_image">summary_large_image</option>
                  <option value="summary">summary</option>
                </select>
              </label>

              <label className="block">
                <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Robots Directive
                </span>
                <select
                  value={form.robots}
                  onChange={(e) => update('robots', e.target.value as MetaTagInput['robots'])}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                >
                  <option value="index, follow">index, follow</option>
                  <option value="noindex, nofollow">noindex, nofollow</option>
                  <option value="index, nofollow">index, nofollow</option>
                  <option value="noindex, follow">noindex, follow</option>
                </select>
              </label>

              <label className="block">
                <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  og:locale
                </span>
                <input
                  type="text"
                  value={form.locale}
                  onChange={(e) => update('locale', e.target.value)}
                  placeholder="en_US"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Live Previews + SEO Recommendations */}
        <section className="lg:col-span-6 min-w-0 space-y-5">
          {/* Search & Social Card Preview */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Live Search & Social Preview
            </h2>

            {/* Search Snippet Mock */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Globe className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                <span className="truncate">{form.url || 'https://example.com/'}</span>
              </div>
              <div className="text-base font-semibold text-blue-600 dark:text-sky-400 line-clamp-1">
                {form.title || 'Untitled Website'}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                {form.description || 'Add a meta description to preview how your snippet summarizes your page.'}
              </p>
            </div>

            {/* Social Share Card Mock */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950">
              <div
                className="h-28 w-full flex flex-col items-center justify-center p-4 text-center border-b border-slate-200 dark:border-slate-800"
                style={{
                  background: `linear-gradient(135deg, ${/^#[0-9a-f]{6}$/i.test(form.themeColor) ? form.themeColor : '#0f172a'}, #1e3a8a)`,
                }}
              >
                <div className="text-xs font-mono text-sky-300 truncate max-w-full">
                  {form.siteName || previewHost}
                </div>
                <div className="text-sm font-bold text-white mt-1 line-clamp-1">
                  {form.title || 'Social Card Title'}
                </div>
                {form.imageUrl && (
                  <div className="text-[11px] font-mono text-slate-300/80 mt-1 truncate max-w-full">
                    og:image → {form.imageUrl}
                  </div>
                )}
              </div>
              <div className="p-3 space-y-0.5">
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {previewHost}
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                  {form.title || 'Website Title'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                  {form.description || 'Open Graph description preview.'}
                </div>
              </div>
            </div>
          </div>

          {/* SEO Recommendations */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Metadata Checks & Recommendations
            </h2>
            <div className="space-y-2 text-xs">
              {recommendations.map((rec, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  {rec.status === 'good' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : rec.status === 'warning' ? (
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {rec.field}:{' '}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">{rec.message}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Generated HTML Code Output */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Generated &lt;head&gt; Meta Tags HTML
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paste this snippet inside your HTML document&apos;s &lt;head&gt; section.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Copied HTML
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy HTML
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadDeveloperTextFile(
                  `<!DOCTYPE html>\n<html lang="en">\n<head>\n${generatedHtml}\n</head>\n<body>\n</body>\n</html>\n`,
                  'meta-tags.html',
                  'text/html;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" /> Download HTML
            </button>
          </div>
        </div>

        <SyntaxCodeViewer code={generatedHtml} language="html" heightClass="h-64 sm:h-72" />
      </section>
    </div>
  );
};
