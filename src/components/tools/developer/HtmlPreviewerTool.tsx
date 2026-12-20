import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Monitor,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Terminal,
} from 'lucide-react';
import {
  buildSandboxedPreviewDocument,
  buildStandaloneHtmlDownload,
} from '../../../utils/developerEngines';
import {
  downloadDeveloperTextFile,
  downloadHtmlProjectZip,
} from '../../../utils/developerStorage';
import { CodeEditorPanel } from './CodeEditorPanel';

const DEFAULT_HTML = `<main class="card">
  <p class="kicker">Sandboxed Preview</p>
  <h1>Hello from HTML Previewer</h1>
  <p>Edit HTML, CSS, or JavaScript and inspect how your layout responds on desktop and mobile screens.</p>
  <button id="demo-btn" type="button">Click to test JS</button>
  <p id="status" class="status"></p>
</main>`;

const DEFAULT_CSS = `* {
  box-sizing: border-box;
}
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1.5rem;
  font-family: system-ui, -apple-system, sans-serif;
  background: linear-gradient(135deg, #0f172a, #1e3a8a);
  color: #f8fafc;
}
.card {
  max-width: 440px;
  width: 100%;
  padding: 2rem;
  border-radius: 1.25rem;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(56, 189, 248, 0.25);
}
.kicker {
  margin: 0 0 0.5rem;
  font-size: 0.75rem;
  font-weight: 700;
  color: #38bdf8;
}
h1 {
  margin: 0 0 0.75rem;
  font-size: 1.5rem;
}
button {
  margin-top: 0.75rem;
  padding: 0.65rem 1.1rem;
  border: 0;
  border-radius: 0.75rem;
  background: #2563eb;
  color: #ffffff;
  font-weight: 600;
  cursor: pointer;
}
.status {
  margin-top: 0.75rem;
  font-size: 0.875rem;
  color: #7dd3fc;
}`;

const DEFAULT_JS = `const btn = document.getElementById('demo-btn');
const statusEl = document.getElementById('status');
let clicks = 0;

if (btn && statusEl) {
  btn.addEventListener('click', () => {
    clicks += 1;
    statusEl.textContent = 'Button clicked ' + clicks + ' time(s) inside sandbox.';
    console.log('Sandbox click count:', clicks);
  });
}`;

interface PreviewLogEntry {
  level: 'log' | 'warn' | 'error';
  text: string;
}

export const HtmlPreviewerTool: React.FC = () => {
  const [html, setHtml] = useState(DEFAULT_HTML);
  const [css, setCss] = useState(DEFAULT_CSS);
  const [js, setJs] = useState(DEFAULT_JS);
  const [activeTab, setActiveTab] = useState<'html' | 'css' | 'javascript'>('html');
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [logs, setLogs] = useState<PreviewLogEntry[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const previewToken = useMemo(() => `lh_prev_${refreshCounter}`, [refreshCounter]);

  const srcDoc = useMemo(
    () =>
      buildSandboxedPreviewDocument({
        html,
        css,
        js,
        previewToken,
      }),
    [html, css, js, previewToken]
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as
        | { source?: string; token?: string; level?: string; text?: string }
        | undefined;
      if (!data || data.source !== 'lifehub-html-preview' || data.token !== previewToken) {
        return;
      }
      const level: PreviewLogEntry['level'] =
        data.level === 'error' ? 'error' : data.level === 'warn' ? 'warn' : 'log';
      setLogs((prev) => [...prev.slice(-24), { level, text: String(data.text || '') }]);
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [previewToken]);

  const handleRefresh = () => {
    setLogs([]);
    setRefreshCounter((c) => c + 1);
  };

  const handleReset = () => {
    setHtml(DEFAULT_HTML);
    setCss(DEFAULT_CSS);
    setJs(DEFAULT_JS);
    setLogs([]);
    setRefreshCounter((c) => c + 1);
  };

  const handleDownloadStandalone = () => {
    const combined = buildStandaloneHtmlDownload(html, css, js);
    downloadDeveloperTextFile(combined, 'index.html', 'text/html;charset=utf-8');
  };

  const handleDownloadZip = async () => {
    const combinedHtml = buildStandaloneHtmlDownload(html, css, js);
    await downloadHtmlProjectZip({ html, css, js, combinedHtml });
  };

  return (
    <div className="space-y-5">
      {/* Security & Controls Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-1">
            {(
              [
                { id: 'desktop', label: 'Desktop', icon: Monitor },
                { id: 'mobile', label: 'Mobile (375px)', icon: Smartphone },
              ] as const
            ).map((vp) => {
              const Icon = vp.icon;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setViewportMode(vp.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    viewportMode === vp.id
                      ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {vp.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Preview
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadStandalone}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" /> Download index.html
          </button>
          <button
            type="button"
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-600 bg-blue-50 dark:bg-blue-950/50 px-3 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950 transition whitespace-nowrap shrink-0"
          >
            <Package className="h-3.5 w-3.5" /> Download Project (.zip)
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 px-4 py-2 text-xs text-blue-800 dark:text-blue-200">
          {notice}
        </div>
      )}

      {/* Split Workspace: Editors + Sandboxed Preview */}
      <div className="grid gap-6 xl:grid-cols-12 items-start">
        {/* Editors Panel */}
        <div className="xl:col-span-6 space-y-3">
          <div className="flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
            {(
              [
                { id: 'html', label: 'HTML' },
                { id: 'css', label: 'CSS' },
                { id: 'javascript', label: 'JavaScript' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'html' && (
            <CodeEditorPanel
              label="index.html (Body Markup)"
              language="html"
              value={html}
              onChange={setHtml}
              heightClass="h-80 sm:h-96"
              placeholder="Write HTML body elements here..."
              onLoadSample={() => setHtml(DEFAULT_HTML)}
              onDownload={() =>
                downloadDeveloperTextFile(html, 'snippet.html', 'text/html;charset=utf-8')
              }
              downloadLabel="HTML"
              onPasteNotice={setNotice}
            />
          )}

          {activeTab === 'css' && (
            <CodeEditorPanel
              label="styles.css"
              language="css"
              value={css}
              onChange={setCss}
              heightClass="h-80 sm:h-96"
              placeholder="Write CSS rules here..."
              onLoadSample={() => setCss(DEFAULT_CSS)}
              onDownload={() =>
                downloadDeveloperTextFile(css, 'styles.css', 'text/css;charset=utf-8')
              }
              downloadLabel="CSS"
              onPasteNotice={setNotice}
            />
          )}

          {activeTab === 'javascript' && (
            <CodeEditorPanel
              label="script.js"
              language="javascript"
              value={js}
              onChange={setJs}
              heightClass="h-80 sm:h-96"
              placeholder="Write JavaScript code for the sandboxed preview..."
              onLoadSample={() => setJs(DEFAULT_JS)}
              onDownload={() =>
                downloadDeveloperTextFile(js, 'script.js', 'application/javascript;charset=utf-8')
              }
              downloadLabel="JS"
              onPasteNotice={setNotice}
            />
          )}
        </div>

        {/* Sandboxed Output Viewport */}
        <div className="xl:col-span-6 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 px-4 py-2.5 text-xs">
              <span className="font-bold text-slate-900 dark:text-slate-100">
                Sandboxed Live Preview ({viewportMode === 'desktop' ? 'Desktop' : '375×420 Mobile'})
              </span>
              <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                Isolated Null-Origin Sandbox
              </span>
            </div>

            <div className="p-3 sm:p-4 bg-slate-100 dark:bg-slate-950 flex justify-center overflow-x-auto">
              <iframe
                key={refreshCounter}
                ref={iframeRef}
                title="Sandboxed HTML Preview"
                sandbox="allow-scripts"
                srcDoc={srcDoc}
                className={`bg-white rounded-xl border border-slate-300 dark:border-slate-700 transition-all ${
                  viewportMode === 'mobile'
                    ? 'w-[375px] max-w-full h-[420px]'
                    : 'w-full h-[420px]'
                }`}
              />
            </div>
          </div>

          {/* Isolated Sandbox Console Output */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-300">
                <Terminal className="h-3.5 w-3.5 text-sky-400" />
                <span>Sandbox Console</span>
              </div>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLogs([])}
                  className="text-[11px] text-slate-400 hover:text-white"
                >
                  Clear logs
                </button>
              )}
            </div>
            <div className="max-h-28 overflow-y-auto font-mono text-[11px] space-y-1">
              {logs.length === 0 ? (
                <div className="text-slate-500">
                  Console messages and runtime errors from inside the sandbox will appear here.
                </div>
              ) : (
                logs.map((entry, idx) => (
                  <div
                    key={idx}
                    className={
                      entry.level === 'error'
                        ? 'text-rose-400'
                        : entry.level === 'warn'
                          ? 'text-amber-300'
                          : 'text-sky-300'
                    }
                  >
                    [{entry.level}] {entry.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Security Architecture Guarantee */}
      <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <span>
          Security note: Previews run inside a strict <code className="font-mono">sandbox=&quot;allow-scripts&quot;</code> frame without <code className="font-mono">allow-same-origin</code> and with <code className="font-mono">connect-src &apos;none&apos;</code> CSP, isolating user code from LifeHub&apos;s DOM, storage, and authentication session.
        </span>
      </div>
    </div>
  );
};
