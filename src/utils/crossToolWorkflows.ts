import type { ToolDefinition } from '../types/tools';

export interface CrossToolNextStep {
  targetToolId: string;
  actionLabel: string;
  reason: string;
}

const TOOL_NEXT_STEPS: Record<string, CrossToolNextStep[]> = {
  'cv-resume-builder': [
    {
      targetToolId: 'career-cv-builder',
      actionLabel: 'Switch to ATS Career CV',
      reason: 'Multi-section career CV with references, templates, and saved career drafts',
    },
    {
      targetToolId: 'job-application-letter-maker',
      actionLabel: 'Write Application Letter',
      reason: 'Pair your resume with a tailored job application letter',
    },
    {
      targetToolId: 'pdf-compressor',
      actionLabel: 'Compress Exported PDF',
      reason: 'Shrink your PDF resume before emailing or uploading to job portals',
    },
  ],
  'career-cv-builder': [
    {
      targetToolId: 'job-application-letter-maker',
      actionLabel: 'Draft Application Letter',
      reason: 'Create a matching cover letter tailored to your CV qualifications',
    },
    {
      targetToolId: 'professional-bio-generator',
      actionLabel: 'Generate Professional Bio',
      reason: 'Summarize your experience for LinkedIn, portfolios, or speaker bios',
    },
    {
      targetToolId: 'cv-resume-builder',
      actionLabel: 'Open Visual Quick CV',
      reason: 'Fast 1-page visual layout studio in Graphic Design',
    },
  ],
  'cover-letter-maker': [
    {
      targetToolId: 'job-application-letter-maker',
      actionLabel: 'Open Career Letter Studio',
      reason: 'Save alongside your Career CV and export formatted PDFs',
    },
    {
      targetToolId: 'grammar-checker',
      actionLabel: 'Check Grammar & Style',
      reason: 'Proofread your letter before sending to recruiters',
    },
    {
      targetToolId: 'career-cv-builder',
      actionLabel: 'Update Your CV',
      reason: 'Ensure your resume highlights match your cover letter',
    },
  ],
  'job-application-letter-maker': [
    {
      targetToolId: 'career-cv-builder',
      actionLabel: 'Open ATS CV Builder',
      reason: 'Complete your application package with a matching PDF CV',
    },
    {
      targetToolId: 'pdf-merger',
      actionLabel: 'Merge CV + Letter PDF',
      reason: 'Combine your cover letter and CV into a single PDF attachment',
    },
  ],
  'invoice-generator': [
    {
      targetToolId: 'receipt-generator',
      actionLabel: 'Issue Payment Receipt',
      reason: 'Generate a matching receipt once your invoice is paid',
    },
    {
      targetToolId: 'pdf-signer',
      actionLabel: 'Sign Invoice PDF',
      reason: 'Add your handwritten signature or approval stamp to the exported PDF',
    },
    {
      targetToolId: 'expense-tracker',
      actionLabel: 'Log Business Expense',
      reason: 'Keep project costs and cash flow tracked in your ledger',
    },
  ],
  'receipt-generator': [
    {
      targetToolId: 'invoice-generator',
      actionLabel: 'Create Full Invoice',
      reason: 'Issue an itemized client invoice with tax and payment terms',
    },
    {
      targetToolId: 'pdf-watermark',
      actionLabel: 'Stamp Receipt PDF',
      reason: 'Add a PAID or confidential stamp onto your exported PDF',
    },
  ],
  'qr-generator': [
    {
      targetToolId: 'business-card-designer',
      actionLabel: 'Use on Business Card',
      reason: 'Download your QR PNG and place it onto a printable 2-sided business card',
    },
    {
      targetToolId: 'qr-scanner',
      actionLabel: 'Test & Scan QR',
      reason: 'Verify that your exported QR image decodes cleanly',
    },
  ],
  'color-palette-generator': [
    {
      targetToolId: 'css-gradient-generator',
      actionLabel: 'Build CSS Gradients',
      reason: 'Turn your palette HEX codes into smooth multi-stop CSS gradients',
    },
    {
      targetToolId: 'logo-maker',
      actionLabel: 'Apply to Logo Maker',
      reason: 'Design a custom brand mark using your chosen palette colors',
    },
    {
      targetToolId: 'poster-flyer-maker',
      actionLabel: 'Use in Poster Studio',
      reason: 'Apply consistent brand colors to posters and flyers',
    },
  ],
  'background-remover': [
    {
      targetToolId: 'passport-photo-maker',
      actionLabel: 'Create Passport Photo',
      reason: 'Place your subject on a compliant solid white or blue passport background',
    },
    {
      targetToolId: 'social-thumbnail-maker',
      actionLabel: 'Use in Thumbnail',
      reason: 'Drop your transparent cutout into a high-impact YouTube thumbnail',
    },
    {
      targetToolId: 'logo-maker',
      actionLabel: 'Use in Logo / Graphic',
      reason: 'Layer your transparent cutout inside a custom graphic design',
    },
  ],
  'grammar-checker': [
    {
      targetToolId: 'sentence-rewriter',
      actionLabel: 'Rewrite for Clarity',
      reason: 'Adjust tone to formal, concise, friendly, or persuasive',
    },
    {
      targetToolId: 'text-translator',
      actionLabel: 'Translate Clean Text',
      reason: 'Translate your proofread text into 27+ languages',
    },
  ],
  'paragraph-summarizer': [
    {
      targetToolId: 'flashcards',
      actionLabel: 'Turn into Flashcards',
      reason: 'Convert key points into active-recall study flashcards',
    },
    {
      targetToolId: 'instagram-caption-generator',
      actionLabel: 'Turn into Social Caption',
      reason: 'Adapt your summary into a shareable creator post',
    },
  ],
  'document-scanner': [
    {
      targetToolId: 'pdf-compressor',
      actionLabel: 'Compress Exported PDF',
      reason: 'Reduce PDF file size before sending via email or WhatsApp',
    },
    {
      targetToolId: 'pdf-signer',
      actionLabel: 'Sign Scanned PDF',
      reason: 'Place your signature and date directly onto your scanned document',
    },
    {
      targetToolId: 'grammar-checker',
      actionLabel: 'Proofread Extracted Text',
      reason: 'Clean up and polish OCR-extracted text for reports or letters',
    },
  ],
};

const CATEGORY_FALLBACK_STEPS: Record<ToolDefinition['category'], CrossToolNextStep[]> = {
  image: [
    {
      targetToolId: 'images-to-pdf',
      actionLabel: 'Convert Image to PDF',
      reason: 'Package edited photos cleanly into an A4 or Letter PDF',
    },
    {
      targetToolId: 'poster-flyer-maker',
      actionLabel: 'Open in Poster Studio',
      reason: 'Use your processed photo in posters, flyers, or announcements',
    },
  ],
  pdf: [
    {
      targetToolId: 'pdf-compressor',
      actionLabel: 'Compress Final PDF',
      reason: 'Optimize PDF size before sharing or archiving',
    },
    {
      targetToolId: 'pdf-protector',
      actionLabel: 'Protect with Password',
      reason: 'Encrypt confidential PDF documents before sending',
    },
  ],
  design: [
    {
      targetToolId: 'color-palette-generator',
      actionLabel: 'Pick Matching Colors',
      reason: 'Generate harmonious HEX palettes for your layout',
    },
    {
      targetToolId: 'image-compressor',
      actionLabel: 'Optimize Exported PNG/JPG',
      reason: 'Compress exported artwork for fast web publishing',
    },
  ],
  writing: [
    {
      targetToolId: 'word-counter',
      actionLabel: 'Check Word & Read Time',
      reason: 'Measure reading duration and keyword density',
    },
    {
      targetToolId: 'text-translator',
      actionLabel: 'Translate Text',
      reason: 'Convert your draft across 27+ languages',
    },
  ],
  business: [
    {
      targetToolId: 'expense-tracker',
      actionLabel: 'Open Expense Ledger',
      reason: 'Track business outflows alongside revenue calculations',
    },
    {
      targetToolId: 'pdf-merger',
      actionLabel: 'Bundle Business PDFs',
      reason: 'Merge exported invoices, receipts, or plans into one packet',
    },
  ],
  wallpaper: [
    {
      targetToolId: 'phone-wallpaper-maker',
      actionLabel: 'Adapt for Mobile Screen',
      reason: 'Re-format your wallpaper into Android or iPhone lock-screen dimensions',
    },
    {
      targetToolId: '4k-hd-wallpaper-creator',
      actionLabel: 'Export True 4K Version',
      reason: 'Render crisp 3840×2160 or 2160×3840 output in PNG, JPG, or WebP',
    },
    {
      targetToolId: 'image-compressor',
      actionLabel: 'Optimize File Size',
      reason: 'Compress exported wallpapers locally for fast sharing',
    },
  ],
  study: [
    {
      targetToolId: 'study-planner',
      actionLabel: 'Schedule Study Session',
      reason: 'Turn today’s practice into an actionable study task',
    },
    {
      targetToolId: 'exam-countdown',
      actionLabel: 'Track Exam Countdown',
      reason: 'Stay on pace for upcoming exam dates',
    },
  ],
  everyday: [
    {
      targetToolId: 'calendar-planner',
      actionLabel: 'Add to Calendar',
      reason: 'Save key dates or reminders directly to your LifeHub calendar',
    },
    {
      targetToolId: 'to-do-list',
      actionLabel: 'Open To-Do List',
      reason: 'Track daily action items alongside your utilities',
    },
  ],
  entertainment: [
    {
      targetToolId: 'daily-learning-challenges',
      actionLabel: 'Try Daily Learning Challenge',
      reason: 'Keep your daily streak going with quick skill drills',
    },
    {
      targetToolId: 'free-wallpapers',
      actionLabel: 'Wallpaper Studio',
      reason: 'Create custom desktop or mobile wallpapers',
    },
  ],
  social: [
    {
      targetToolId: 'content-calendar-maker',
      actionLabel: 'Schedule on Content Calendar',
      reason: 'Plan publish dates and track post statuses across platforms',
    },
    {
      targetToolId: 'social-thumbnail-maker',
      actionLabel: 'Design Matching Visual',
      reason: 'Create a custom thumbnail or social banner for your post',
    },
  ],
  developer: [
    {
      targetToolId: 'html-previewer',
      actionLabel: 'Test in Live Sandbox',
      reason: 'Preview HTML/CSS/JS behavior safely in an isolated iframe',
    },
    {
      targetToolId: 'colour-code-converter',
      actionLabel: 'Convert HEX / RGB / HSL',
      reason: 'Translate color values across web formats',
    },
  ],
  career: [
    {
      targetToolId: 'goal-tracker',
      actionLabel: 'Review Milestones',
      reason: 'Connect daily tasks and habits to longer-term career goals',
    },
    {
      targetToolId: 'meeting-notes-maker',
      actionLabel: 'Capture Meeting Notes',
      reason: 'Document action items and export clean meeting summaries',
    },
  ],
};

export function getNextStepWorkflows(tool: ToolDefinition): CrossToolNextStep[] {
  const direct = TOOL_NEXT_STEPS[tool.id];
  if (direct && direct.length > 0) return direct;
  return (CATEGORY_FALLBACK_STEPS[tool.category] || []).filter(
    (step) => step.targetToolId !== tool.id
  );
}

export interface WorkspaceBackupPayload {
  app: 'LifeHub';
  version: 1;
  exportedAt: string;
  keyCount: number;
  entries: Record<string, string>;
}

export function exportWorkspaceBackupJson(): WorkspaceBackupPayload {
  const entries: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith('lifehub_')) continue;
    const val = localStorage.getItem(key);
    if (val !== null) entries[key] = val;
  }
  return {
    app: 'LifeHub',
    version: 1,
    exportedAt: new Date().toISOString(),
    keyCount: Object.keys(entries).length,
    entries,
  };
}

export function restoreWorkspaceBackupJson(
  rawJson: string
): { ok: true; restoredKeys: number } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<WorkspaceBackupPayload>;
    if (!parsed || parsed.app !== 'LifeHub' || typeof parsed.entries !== 'object' || !parsed.entries) {
      return { ok: false, error: 'Invalid LifeHub backup file format.' };
    }
    const keys = Object.keys(parsed.entries).filter((k) => k.startsWith('lifehub_'));
    if (keys.length === 0) {
      return { ok: false, error: 'Backup file contains no LifeHub workspace entries.' };
    }
    let count = 0;
    for (const key of keys) {
      const val = parsed.entries[key];
      if (typeof val === 'string') {
        localStorage.setItem(key, val);
        count++;
      }
    }
    return { ok: true, restoredKeys: count };
  } catch {
    return { ok: false, error: 'Could not parse JSON backup file.' };
  }
}
