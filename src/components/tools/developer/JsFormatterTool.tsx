import React from 'react';
import { processJs } from '../../../utils/developerEngines';
import { FormatterToolShell } from './FormatterToolShell';

const SAMPLE_JS = `function calculateTotal(items,taxRate=0.1){if(!Array.isArray(items)){return 0;}const subtotal=items.reduce((sum,item)=>sum+(item.price*item.qty),0);return Number((subtotal*(1+taxRate)).toFixed(2));}
const summary=calculateTotal([{name:'License',price:29,qty:2}]);console.log('Total:',summary);`;

export const JsFormatterTool: React.FC = () => (
  <FormatterToolShell
    language="javascript"
    editorLabel="Input JavaScript"
    outputLabel="Formatted / Minified JavaScript"
    sampleCode={SAMPLE_JS}
    downloadFilename="script.js"
    downloadMimeType="application/javascript;charset=utf-8"
    placeholder="Paste or type JavaScript (ES6+) code here..."
    securityNote="Parsed statically using Acorn AST in memory — user JavaScript is never executed or stored."
    processFn={processJs}
  />
);
