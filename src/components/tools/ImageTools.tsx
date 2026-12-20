import React from 'react';
import {
  ImageOptimizeTools,
  type OptimizeToolId,
} from './image/ImageOptimizeTools';
import {
  ImageAdjustTools,
  type AdjustToolId,
} from './image/ImageAdjustTools';
import {
  ImageStudioA,
  type StudioAToolId,
} from './image/ImageStudioA';
import {
  ImageStudioB,
  type StudioBToolId,
} from './image/ImageStudioB';

export type ImageToolId =
  | OptimizeToolId
  | AdjustToolId
  | StudioAToolId
  | StudioBToolId;

const OPTIMIZE_IDS = new Set<string>([
  'image-compressor',
  'image-resizer',
  'image-converter',
  'image-format-converter',
  'image-upscaler',
]);

const ADJUST_IDS = new Set<string>([
  'image-cropper',
  'image-filters',
  'image-brightness-adjuster',
  'image-contrast-adjuster',
  'image-rotator',
  'image-blur-tool',
]);

const STUDIO_A_IDS = new Set<string>([
  'background-remover',
  'photo-enhancer',
  'image-watermark-maker',
]);

const STUDIO_B_IDS = new Set<string>([
  'photo-editor',
  'photo-collage-maker',
  'passport-photo-maker',
]);

export const ImageTools: React.FC<{ toolId: ImageToolId }> = ({ toolId }) => {
  if (OPTIMIZE_IDS.has(toolId)) {
    return <ImageOptimizeTools key={toolId} toolId={toolId as OptimizeToolId} />;
  }
  if (ADJUST_IDS.has(toolId)) {
    return <ImageAdjustTools key={toolId} toolId={toolId as AdjustToolId} />;
  }
  if (STUDIO_A_IDS.has(toolId)) {
    return <ImageStudioA key={toolId} toolId={toolId as StudioAToolId} />;
  }
  if (STUDIO_B_IDS.has(toolId)) {
    return <ImageStudioB key={toolId} toolId={toolId as StudioBToolId} />;
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-600 dark:text-slate-400">
      Unsupported image tool: <code className="font-mono">{toolId}</code>
    </div>
  );
};
