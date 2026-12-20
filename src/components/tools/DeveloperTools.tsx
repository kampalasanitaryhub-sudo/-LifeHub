import React from 'react';
import type { DeveloperToolId } from '../../types/developer';
import { HtmlFormatterTool } from './developer/HtmlFormatterTool';
import { CssFormatterTool } from './developer/CssFormatterTool';
import { JsFormatterTool } from './developer/JsFormatterTool';
import { JsonFormatterTool } from './developer/JsonFormatterTool';
import { ColorCodeConverterTool } from './developer/ColorCodeConverterTool';
import { MetaTagGeneratorTool } from './developer/MetaTagGeneratorTool';
import { HtmlPreviewerTool } from './developer/HtmlPreviewerTool';
import { CssGradientGeneratorTool } from './developer/CssGradientGeneratorTool';
import { PasswordStrengthTool } from './developer/PasswordStrengthTool';

export type { DeveloperToolId };

export const DeveloperTools: React.FC<{ toolId: DeveloperToolId }> = ({ toolId }) => {
  switch (toolId) {
    case 'html-formatter':
      return <HtmlFormatterTool />;
    case 'css-formatter':
      return <CssFormatterTool />;
    case 'javascript-formatter':
      return <JsFormatterTool />;
    case 'json-formatter':
      return <JsonFormatterTool />;
    case 'colour-code-converter':
      return <ColorCodeConverterTool />;
    case 'website-meta-tag-generator':
      return <MetaTagGeneratorTool />;
    case 'html-previewer':
      return <HtmlPreviewerTool />;
    case 'css-gradient-generator':
      return <CssGradientGeneratorTool />;
    case 'password-strength-checker':
      return <PasswordStrengthTool />;
    default:
      return <HtmlFormatterTool />;
  }
};
