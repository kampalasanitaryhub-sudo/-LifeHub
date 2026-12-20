import React from 'react';
import type { GraphicDesignToolId } from '../../types/graphicDesign';
import { DesignStudioEditor } from './design/DesignStudioEditor';
import { ColorPaletteTool } from './design/ColorPaletteTool';

export type DesignToolId = GraphicDesignToolId;

export const DesignTools: React.FC<{ toolId: DesignToolId }> = ({ toolId }) => {
  if (toolId === 'color-palette-generator') {
    return <ColorPaletteTool />;
  }
  return <DesignStudioEditor toolId={toolId} />;
};
