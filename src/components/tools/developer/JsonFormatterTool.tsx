import React from 'react';
import { processJson } from '../../../utils/developerEngines';
import { FormatterToolShell } from './FormatterToolShell';

const SAMPLE_JSON = `{"project":"LifeHub Developer Suite","version":1,"features":["HTML Formatter","CSS Formatter","JSON Validator","Sandboxed Preview"],"settings":{"theme":"dark-navy","indent":2,"localOnly":true}}`;

export const JsonFormatterTool: React.FC = () => (
  <FormatterToolShell
    language="json"
    editorLabel="Input JSON"
    outputLabel="Validated / Formatted JSON"
    sampleCode={SAMPLE_JSON}
    downloadFilename="data.json"
    downloadMimeType="application/json;charset=utf-8"
    placeholder='Paste JSON payload here, e.g. {"key": "value"}...'
    securityNote="Validated and pretty-printed locally in your browser. Private payloads never leave your device."
    processFn={processJson}
  />
);
