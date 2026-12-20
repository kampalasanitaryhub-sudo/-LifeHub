import React from 'react';
import { processCss } from '../../../utils/developerEngines';
import { FormatterToolShell } from './FormatterToolShell';

const SAMPLE_CSS = `:root{--navy:#0f172a;--cobalt:#2563eb;}
.hero-panel{display:grid;gap:1.5rem;padding:2rem;background:linear-gradient(135deg,var(--navy),#1e3a8a);color:#ffffff;border-radius:1rem;}
@media (max-width:768px){.hero-panel{padding:1.25rem;gap:1rem;}}`;

export const CssFormatterTool: React.FC = () => (
  <FormatterToolShell
    language="css"
    editorLabel="Input CSS"
    outputLabel="Formatted / Minified CSS"
    sampleCode={SAMPLE_CSS}
    downloadFilename="styles.css"
    downloadMimeType="text/css;charset=utf-8"
    placeholder="Paste or type CSS rules here..."
    securityNote="Formatted and validated locally in memory — your stylesheets are never transmitted or saved."
    processFn={processCss}
  />
);
