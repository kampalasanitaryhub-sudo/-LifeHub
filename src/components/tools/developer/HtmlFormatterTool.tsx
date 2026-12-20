import React from 'react';
import { processHtml } from '../../../utils/developerEngines';
import { FormatterToolShell } from './FormatterToolShell';

const SAMPLE_HTML = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Sample Landing Card</title><style>.card{padding:24px;border-radius:16px;background:#0f172a;color:#f8fafc}</style></head>
<body><main class="card"><h1>Developer Tools</h1><p>Cleanly formatted HTML with nested inline styling and scripts.</p><a href="#docs">Read Documentation</a></main></body>
</html>`;

export const HtmlFormatterTool: React.FC = () => (
  <FormatterToolShell
    language="html"
    editorLabel="Input HTML"
    outputLabel="Formatted / Minified HTML"
    sampleCode={SAMPLE_HTML}
    downloadFilename="formatted-page.html"
    downloadMimeType="text/html;charset=utf-8"
    placeholder="Paste or type HTML markup here..."
    securityNote="Processed locally in your browser without storing or executing any HTML markup."
    processFn={processHtml}
  />
);
