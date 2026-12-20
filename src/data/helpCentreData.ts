import type { HelpTab } from '../components/HelpCentrePage';

export type TutorialCategoryId =
  | 'all'
  | 'business'
  | 'image'
  | 'career'
  | 'social'
  | 'study'
  | 'design'
  | 'pdf'
  | 'wallpaper'
  | 'utilities';

export interface ToolTutorial {
  id: string;
  toolId: string;
  title: string;
  category: Exclude<TutorialCategoryId, 'all'>;
  categoryLabel: string;
  summary: string;
  whatItDoes: string;
  whenToUse: string;
  howToOpen: string;
  diagramSteps: [string, string, string];
  steps: string[];
  howToSave: string;
  tips: string[];
  warning: string;
  relatedIds: string[];
  keywords: string[];
}

export interface GettingStartedStep {
  stepNumber: number;
  title: string;
  summary: string;
  instructions: string[];
  actionLabel: string;
  targetHash: string;
}

export interface TroubleshootingGuide {
  id: string;
  issue: string;
  summary: string;
  causes: string[];
  steps: string[];
  actionLabel?: string;
  targetHash?: string;
  keywords: string[];
}

export type FaqCategory =
  | 'Account & Sign-In'
  | 'Getting Started'
  | 'Using Tools'
  | 'Saving & Workspace'
  | 'Cloud Synchronization'
  | 'Support & Privacy';

export interface HelpFaqItem {
  id: string;
  category: FaqCategory;
  q: string;
  a: string;
  actionLabel?: string;
  targetHash?: string;
}

export interface PopularHelpTopic {
  id: string;
  title: string;
  description: string;
  tab: HelpTab;
  targetSectionId?: string;
}

export const TUTORIAL_CATEGORIES: Array<{ id: TutorialCategoryId; label: string }> = [
  { id: 'all', label: 'All Tutorials' },
  { id: 'business', label: 'Business Tools' },
  { id: 'image', label: 'Image & Photo' },
  { id: 'career', label: 'Career & Productivity' },
  { id: 'social', label: 'Social Media' },
  { id: 'study', label: 'Education & Study' },
  { id: 'design', label: 'Graphic Design' },
  { id: 'pdf', label: 'PDF & Documents' },
  { id: 'wallpaper', label: 'Wallpaper Studio' },
  { id: 'utilities', label: 'Developer & Everyday' },
];

export const POPULAR_HELP_TOPICS: PopularHelpTopic[] = [
  {
    id: 'topic-getting-started',
    title: 'Getting Started with LifeHub',
    description: '10-step beginner walkthrough for navigation, search, Favourites, and Workspace.',
    tab: 'getting-started',
  },
  {
    id: 'topic-tutorials',
    title: 'Step-by-Step Tool Tutorials',
    description: '32 practical guides across Business, Image, PDF, Study, Design, and Wallpapers.',
    tab: 'tutorials',
  },
  {
    id: 'topic-account-sync',
    title: 'Account & Cloud Synchronization',
    description: 'Sign in with Google, transfer guest data, and manage Profile settings.',
    tab: 'faq',
  },
  {
    id: 'topic-troubleshooting',
    title: 'Troubleshooting Common Issues',
    description: 'Fix slow pages, blocked sign-in popups, upload formats, or download issues.',
    tab: 'troubleshooting',
  },
  {
    id: 'topic-ai',
    title: 'Using LifeHub AI Assistant',
    description: 'Ask questions, transfer drafts to editors, and verify AI availability.',
    tab: 'getting-started',
  },
  {
    id: 'topic-support',
    title: 'Contact & Feedback',
    description: 'Submit bug reports, tool issues, or feature suggestions to our support log.',
    tab: 'support',
  },
];

export const GETTING_STARTED_STEPS: GettingStartedStep[] = [
  {
    stepNumber: 1,
    title: 'What LifeHub Is',
    summary:
      'LifeHub is a free, browser-first digital workspace bringing 151 everyday tools, Personal Workspace, and LifeHub AI together in one place.',
    instructions: [
      'Open any tool immediately without paywalls or mandatory registration.',
      'Core photo, PDF, design, calculator, and study tools run directly in your browser so private files stay on your device.',
      'Sign in optionally with Google whenever you want your projects and preferences synchronized across devices.',
    ],
    actionLabel: 'Go to Homepage',
    targetHash: '#home',
  },
  {
    stepNumber: 2,
    title: 'How to Navigate the Homepage',
    summary:
      'Use the clean top navigation bar on desktop or the 5-tab bar on mobile to switch between Home, Categories, Workspace, Favourites, and Profile.',
    instructions: [
      'Desktop displays all 5 main destinations cleanly across the top header alongside Global Search, Notifications, Language, and Profile.',
      'On Home, jump straight into Featured Tools, Popular Tools, Recently Used Tools, or your Pinned Quick Dock.',
      'Click "Customize" on the Homepage Dashboard to show, hide, or reorder sections to fit your daily routine.',
    ],
    actionLabel: 'Explore Home Dashboard',
    targetHash: '#home',
  },
  {
    stepNumber: 3,
    title: 'How to Find Tools',
    summary:
      'Locate any tool in seconds using homepage shelves, Quick Dock pins, Category filters, or keyboard shortcuts.',
    instructions: [
      'Browse the Featured and Popular sections on Home to open top tools with one tap.',
      'Check Recently Used Tools on Home or inside Workspace → Recent Activity to pick up where you left off.',
      'Press Ctrl + K (or / on desktop) anywhere inside LifeHub to open the instant Quick Jump command palette.',
    ],
    actionLabel: 'Open Global Search',
    targetHash: '#search',
  },
  {
    stepNumber: 4,
    title: 'How to Use Categories',
    summary:
      'LifeHub organizes every tool into 12 clear categories so you can browse related workflows together.',
    instructions: [
      'Tap Categories in the main navigation bar to view all 12 official LifeHub categories and exact tool counts.',
      'Click any category card—such as Business Tools, Image & Photo Tools, PDF & Document Tools, or Wallpaper Studio.',
      'Filter tools inside a category hub and tap any tool card to open its interactive workspace.',
    ],
    actionLabel: 'Browse All 12 Categories',
    targetHash: '#categories',
  },
  {
    stepNumber: 5,
    title: 'How to Search for Tools',
    summary:
      'The Global Search bar matches tool names, descriptions, keywords, categories, and saved workspace items.',
    instructions: [
      'Click the Search bar and type a keyword like "invoice", "CV", "photo", "PDF", or "wallpaper".',
      'Select an instant suggestion from the dropdown or press Enter to view the full filtered Search Results page.',
      'Use the clear (X) button to reset your search and browse recent queries.',
    ],
    actionLabel: 'Search Tools Now',
    targetHash: '#search',
  },
  {
    stepNumber: 6,
    title: 'How to Add Tools to Favourites',
    summary:
      'Save tools you rely on every day to Favourites or pin up to 8 shortcuts to your homepage Quick Dock.',
    instructions: [
      'Tap the bookmark/heart icon on any tool card or inside a tool header to add it to Favourites.',
      'Open Favourites from the main navigation bar to view, search, or reorder your saved tools.',
      'Pin up to 8 top tools so they stay visible in your Quick Dock right on the homepage.',
    ],
    actionLabel: 'Open Favourites',
    targetHash: '#favorites',
  },
  {
    stepNumber: 7,
    title: 'How to Use Workspace',
    summary:
      'Workspace is your personal hub for managing Projects, Tasks, Documents, Designs, AI Creations, Folders, and Cloud Storage.',
    instructions: [
      'Tap Workspace in the main navigation bar to view your summary dashboard and recent activity.',
      'Create projects in My Projects, add action items in My Tasks, and group items cleanly inside My Folders.',
      'Use the Workspace search bar to jump straight to any saved document, design, project, or AI draft.',
    ],
    actionLabel: 'Open My Workspace',
    targetHash: '#workspace',
  },
  {
    stepNumber: 8,
    title: 'How to Save Documents and Designs',
    summary:
      'Export finished files straight to your device Downloads folder and store editable drafts in Workspace.',
    instructions: [
      'Inside editors such as Photo Editor, Logo Maker, Wallpaper Studio, or PDF Tools, click Download / Export to save PNG, JPG, SVG, or PDF files locally.',
      'Click Save / Save to Workspace inside supported tools (CV Builder, Writing tools, Design Studio, Wallpaper Studio) to reopen and edit drafts later.',
      'Signed-in users automatically sync editable metadata via Firebase; guest data remains saved safely in this browser.',
    ],
    actionLabel: 'View My Documents',
    targetHash: '#workspace?section=documents',
  },
  {
    stepNumber: 9,
    title: 'How to Access Profile and Account Settings',
    summary:
      'Manage your name, bio, avatar photo, Light/Dark theme, custom colours, language (including Arabic RTL), Cloud Sync, and security.',
    instructions: [
      'Tap Profile in the main navigation bar (or click your avatar / Sign In button in the top header).',
      'Sign in with Google to enable cloud sync, or use Personal Information to edit your display name, full name, bio, and avatar.',
      'Customize Light/Dark mode, Midnight Navy or accent presets, and any of 10 languages in Preferences & Appearance.',
    ],
    actionLabel: 'Open Profile & Settings',
    targetHash: '#profile',
  },
  {
    stepNumber: 10,
    title: 'How to Use LifeHub AI Assistant (If Configured)',
    summary:
      'Chat with LifeHub AI for writing, business plans, study explanations, career prep, coding help, and direct tool draft transfers.',
    instructions: [
      'Open LifeHub AI Assistant from the homepage banner or the floating LifeHub AI button.',
      'Click any suggested prompt on the welcome screen or type your question and choose a capability focus mode.',
      'If a server-side Gemini API key is configured, click recommended LifeHub tool cards below a reply to open the matching editor pre-loaded with your AI draft.',
    ],
    actionLabel: 'Open LifeHub AI',
    targetHash: '#assistant',
  },
];

export const TOOL_TUTORIALS: ToolTutorial[] = [
  // BUSINESS TOOLS (4)
  {
    id: 'tut-invoice-generator',
    toolId: 'invoice-generator',
    title: 'Invoice Generator',
    category: 'business',
    categoryLabel: 'Business Tools',
    summary: 'Create itemized client invoices with taxes, discounts, and clean PDF export.',
    whatItDoes:
      'Generates professional itemized invoices with automatic subtotals, tax and discount calculations, currency selection, and print-ready PDF export.',
    whenToUse:
      'Use whenever billing clients for freelance projects, consulting retainers, retail orders, or completed services.',
    howToOpen: 'Open Categories → Business Tools → Professional Invoice Generator.',
    diagramSteps: ['Enter Client Info', 'Add Line Items', 'Export Invoice PDF'],
    steps: [
      'Click Open Invoice Generator to launch the invoice workspace.',
      'Enter your business name, logo/details, client name, invoice number, and issue/due dates.',
      'Select your preferred currency and add line items with quantities and unit prices.',
      'Adjust tax percentage, discounts, or payment notes—totals calculate live automatically.',
      'Review the invoice preview and export or print your final PDF document.',
    ],
    howToSave:
      'Click Download / Print PDF to save the invoice to your device Downloads folder. Turn off browser "Headers and footers" in Print settings for clean margins.',
    tips: [
      'Use sequential invoice numbers (e.g., INV-2026-001) to keep accounting organized.',
      'Include clear payment instructions and due dates in the footer notes.',
    ],
    warning:
      'Verify tax rates, currency symbols, and client billing details before sending invoices.',
    relatedIds: ['tut-expense-tracker', 'tut-profit-calculator', 'tut-business-name'],
    keywords: ['invoice', 'billing', 'client', 'tax', 'receipt', 'pdf', 'business'],
  },
  {
    id: 'tut-business-name',
    toolId: 'business-name-generator',
    title: 'Business Name Generator',
    category: 'business',
    categoryLabel: 'Business Tools',
    summary: 'Brainstorm brandable business, studio, shop, or startup names from keywords.',
    whatItDoes:
      'Combines industry keywords, styles, and naming patterns locally to produce dozens of memorable business and brand name ideas.',
    whenToUse:
      'Use when launching a new company, product line, agency, online store, or side project.',
    howToOpen: 'Open Categories → Business Tools → Business Name Generator.',
    diagramSteps: ['Enter Keywords', 'Pick Brand Style', 'Copy & Shortlist'],
    steps: [
      'Launch Business Name Generator from Business Tools.',
      'Type 1–3 core keywords describing your niche, product, or location.',
      'Choose a naming style or industry tone and click Generate Names.',
      'Review the generated ideas, mark favourites, and copy top candidates.',
    ],
    howToSave:
      'Click Copy next to any favourite name or pair top picks with Logo Maker and Business Card Designer.',
    tips: [
      'Test two-word combinations (e.g., core noun + action word) for memorable domain names.',
    ],
    warning:
      'Check local business registries and trademark databases before legally registering a chosen name.',
    relatedIds: ['tut-logo-maker', 'tut-business-card', 'tut-invoice-generator'],
    keywords: ['business name', 'brand', 'startup', 'naming', 'company'],
  },
  {
    id: 'tut-profit-calculator',
    toolId: 'profit-margin-calculator',
    title: 'Profit Calculator',
    category: 'business',
    categoryLabel: 'Business Tools',
    summary: 'Calculate gross profit, net margin percentage, markup, and break-even pricing.',
    whatItDoes:
      'Computes profit amount, gross margin %, and markup % instantly from your unit cost, expenses, and selling price.',
    whenToUse:
      'Use when pricing physical products, quoting service packages, or checking whether discounts hurt profitability.',
    howToOpen: 'Open Categories → Business Tools → Profit Calculator.',
    diagramSteps: ['Enter Cost & Price', 'Review Margin %', 'Copy Summary'],
    steps: [
      'Open Profit Calculator from Business Tools.',
      'Enter your Cost of Goods / unit cost and your planned Selling Price.',
      'Optionally adjust quantity or additional per-unit costs.',
      'Inspect live Profit, Margin %, and Markup % outputs immediately.',
    ],
    howToSave:
      'Copy or note final pricing numbers into your Business Plan or Invoice Generator.',
    tips: [
      'Remember Margin % divides profit by selling price, while Markup % divides profit by cost.',
    ],
    warning:
      'Always factor in shipping, payment fees, and taxes alongside base product cost.',
    relatedIds: ['tut-expense-tracker', 'tut-invoice-generator'],
    keywords: ['profit', 'margin', 'markup', 'pricing', 'cost', 'revenue', 'calculator'],
  },
  {
    id: 'tut-expense-tracker',
    toolId: 'expense-tracker',
    title: 'Expense Tracker',
    category: 'business',
    categoryLabel: 'Business Tools',
    summary: 'Record categorized business expenses, track spending totals, and sync entries.',
    whatItDoes:
      'Logs dated expenses across categories (Rent, Transport, Food, Salaries, Utilities, Marketing, Supplies, Other) with category breakdowns and CSV/summary review.',
    whenToUse:
      'Use weekly or daily to stay on top of operating costs and prepare clean spending totals.',
    howToOpen: 'Open Categories → Business Tools → Expense Tracker.',
    diagramSteps: ['Log Expense', 'Assign Category', 'Track & Sync'],
    steps: [
      'Open Expense Tracker from Business Tools.',
      'Enter the date, category, short description, amount, and payment method.',
      'Click Add Expense to record it into your ledger.',
      'Filter or review category totals and remove or update entries anytime.',
    ],
    howToSave:
      'Entries save automatically in your browser and synchronize to Firebase Cloud when signed in with Google.',
    tips: [
      'Keep descriptions concise and consistent (e.g., "Monthly internet fibre") for easier monthly filtering.',
    ],
    warning:
      'Expense Tracker helps track operational figures; always keep official receipts for tax filings.',
    relatedIds: ['tut-profit-calculator', 'tut-invoice-generator'],
    keywords: ['expense', 'spending', 'budget', 'ledger', 'accounting', 'business'],
  },

  // IMAGE & PHOTO TOOLS (4)
  {
    id: 'tut-image-compressor',
    toolId: 'image-compressor',
    title: 'Image Compressor',
    category: 'image',
    categoryLabel: 'Image & Photo Tools',
    summary: 'Shrink JPG, PNG, and WebP file sizes privately in browser memory.',
    whatItDoes:
      'Reduces image file size using HTML5 Canvas compression while letting you preview clarity and target quality percentage.',
    whenToUse:
      'Use before uploading photos to websites, portals with file size limits, emails, or WhatsApp.',
    howToOpen: 'Open Categories → Image & Photo Tools → Image Compressor.',
    diagramSteps: ['Upload Photo', 'Tune Quality %', 'Download Smaller File'],
    steps: [
      'Open Image Compressor from Image & Photo Tools.',
      'Drag and drop or select a JPG, PNG, or WebP photo from your device.',
      'Adjust the quality slider (e.g., 75%–85%) and output format (WebP or JPEG).',
      'Compare original vs compressed size and click Download when satisfied.',
    ],
    howToSave:
      'Click Download Compressed Image to save the optimized file to your Downloads folder.',
    tips: [
      '80% WebP or JPEG usually cuts file size by 60–80% with virtually identical visual sharpness.',
    ],
    warning:
      'Compressing an already heavily compressed JPEG repeatedly can introduce block artifacts—always start from the original photo.',
    relatedIds: ['tut-image-resizer', 'tut-photo-editor', 'tut-background-remover'],
    keywords: ['compress', 'shrink', 'optimize', 'image', 'jpg', 'png', 'webp', 'kb', 'mb'],
  },
  {
    id: 'tut-image-resizer',
    toolId: 'image-resizer',
    title: 'Image Resizer',
    category: 'image',
    categoryLabel: 'Image & Photo Tools',
    summary: 'Resize images to exact pixel width and height with optional aspect-ratio lock.',
    whatItDoes:
      'Changes image dimensions cleanly in your browser for social posts, thumbnails, web banners, or passport/ID size specs.',
    whenToUse:
      'Use whenever a website, print shop, or social platform requires exact pixel dimensions.',
    howToOpen: 'Open Categories → Image & Photo Tools → Image Resizer.',
    diagramSteps: ['Pick Image', 'Set Width & Height', 'Export Resized'],
    steps: [
      'Open Image Resizer from Image & Photo Tools.',
      'Upload an image from your phone or computer.',
      'Keep Aspect Ratio Lock enabled to prevent stretching, or enter custom width and height.',
      'Choose your output format and click Resize & Download.',
    ],
    howToSave:
      'Click Download to save the resized image locally; your original photo remains untouched.',
    tips: [
      'Downscaling large 4K photos before sharing makes uploads much faster.',
    ],
    warning:
      'Enlarging tiny low-resolution images dramatically beyond their native size may look soft.',
    relatedIds: ['tut-image-compressor', 'tut-photo-editor', 'tut-background-remover'],
    keywords: ['resize', 'dimensions', 'pixels', 'width', 'height', 'scale', 'image'],
  },
  {
    id: 'tut-background-remover',
    toolId: 'background-remover',
    title: 'Background Remover',
    category: 'image',
    categoryLabel: 'Image & Photo Tools',
    summary: 'Isolate portraits or subjects on transparent, solid, or custom backgrounds locally.',
    whatItDoes:
      'Separates the main subject from its background directly inside your browser so you can export transparent PNGs or swap backdrop colours.',
    whenToUse:
      'Use for profile headshots, ID/passport style cutouts, product listings, stickers, or thumbnails.',
    howToOpen: 'Open Categories → Image & Photo Tools → Background Remover.',
    diagramSteps: ['Upload Photo', 'Refine Edge / Backdrop', 'Export PNG'],
    steps: [
      'Open Background Remover from Image & Photo Tools.',
      'Select a portrait or subject photo with clear foreground separation.',
      'Wait briefly for browser processing, then pick transparent background or a solid/gradient backdrop.',
      'Fine-tune edge smoothing if needed and export as PNG.',
    ],
    howToSave:
      'Download as transparent PNG to preserve alpha transparency for Logo Maker, Poster Maker, or presentations.',
    tips: [
      'Photos with good lighting and contrast between subject and background produce the cleanest cutouts.',
    ],
    warning:
      'Very large RAW/40MP photos on mobile tabs should be resized first using Image Resizer for faster processing.',
    relatedIds: ['tut-photo-editor', 'tut-image-resizer', 'tut-logo-maker'],
    keywords: ['background remover', 'transparent', 'cutout', 'png', 'portrait', 'photo'],
  },
  {
    id: 'tut-photo-editor',
    toolId: 'photo-editor',
    title: 'Photo Editor',
    category: 'image',
    categoryLabel: 'Image & Photo Tools',
    summary: 'Adjust brightness, contrast, saturation, rotation, filters, and save projects.',
    whatItDoes:
      'Provides non-destructive browser image editing with exposure, colour balance, preset filters, framing, and Workspace project saving.',
    whenToUse:
      'Use to polish photos, brighten dark shots, apply consistent filters, or prepare visuals for social media.',
    howToOpen: 'Open Categories → Image & Photo Tools → Photo Editor.',
    diagramSteps: ['Open Photo', 'Tune Light & Filters', 'Export or Save'],
    steps: [
      'Launch Photo Editor from Image & Photo Tools.',
      'Upload your JPG, PNG, or WebP photo.',
      'Adjust brightness, contrast, warmth, saturation, or preset filters with live preview.',
      'Export the edited photo or save the project state inside Workspace → My Designs.',
    ],
    howToSave:
      'Click Download for a finished JPG/PNG file, or Save Project to reopen your edits later in Workspace.',
    tips: [
      'Subtle contrast (+8 to +15) and slight warmth often look more natural than heavy filters.',
    ],
    warning:
      'Over-brightening highlights can wash out sky and skin details.',
    relatedIds: ['tut-image-compressor', 'tut-background-remover', 'tut-image-resizer'],
    keywords: ['photo editor', 'filter', 'brightness', 'contrast', 'adjust', 'edit photo'],
  },

  // CAREER & PRODUCTIVITY (3)
  {
    id: 'tut-cv-builder',
    toolId: 'career-cv-builder',
    title: 'CV and Resume Builder',
    category: 'career',
    categoryLabel: 'Career & Productivity',
    summary: 'Build a structured, ATS-friendly CV with live preview, templates, and PDF export.',
    whatItDoes:
      'Organizes personal details, career summary, work experience, education, skills, languages, and references into clean multi-template CV layouts.',
    whenToUse:
      'Use when applying for jobs, internships, scholarships, or refreshing your professional resume.',
    howToOpen: 'Open Categories → Career & Productivity → CV and Resume Builder.',
    diagramSteps: ['Fill Sections', 'Choose Template', 'Save or Print PDF'],
    steps: [
      'Open CV and Resume Builder from Career & Productivity (or Graphic Design).',
      'Fill out Contact Info, Professional Summary, Work Experience, Education, and Skills.',
      'Select a clean template layout and accent colour in the live preview pane.',
      'Save your draft to Workspace so you can edit or tailor it for future job applications.',
      'Click Print / Save PDF to export your finished CV.',
    ],
    howToSave:
      'Click Save CV to store it under Workspace → My Documents, and use Print / Save PDF to export an unbranded PDF file.',
    tips: [
      'Lead experience bullet points with strong verbs and measurable outcomes (numbers, %, time saved).',
      'Use LifeHub AI Assistant to polish your summary and transfer it directly with "Apply AI Text to Summary".',
    ],
    warning:
      'Uncheck "Headers and footers" inside your browser Print dialog so dates and page URLs do not appear on your CV.',
    relatedIds: ['tut-daily-planner', 'tut-goal-tracker', 'tut-pdf-compressor'],
    keywords: ['cv', 'resume', 'career', 'job', 'application', 'pdf'],
  },
  {
    id: 'tut-daily-planner',
    toolId: 'daily-planner',
    title: 'Daily Planner',
    category: 'career',
    categoryLabel: 'Career & Productivity',
    summary: 'Structure time-blocked daily priorities, schedule blocks, and action items.',
    whatItDoes:
      'Helps organize each day into scheduled time blocks, top priorities, and completed checklists synced with your Workspace.',
    whenToUse:
      'Use every morning or the evening before to plan focused work, study, and personal commitments.',
    howToOpen: 'Open Categories → Career & Productivity → Daily Planner.',
    diagramSteps: ['Set Top 3 Tasks', 'Schedule Time Blocks', 'Check Off Progress'],
    steps: [
      'Launch Daily Planner from Career & Productivity.',
      'Add your top daily priorities and assign realistic start/end times.',
      'Group tasks by Work, Study, or Personal focus.',
      'Tick items off as you finish them to keep your Workspace activity updated.',
    ],
    howToSave:
      'Plans save automatically locally and sync to Firebase Firestore when signed in with Google.',
    tips: [
      'Limit top must-do priorities to 3 tasks per day so unexpected interruptions do not derail your schedule.',
    ],
    warning:
      'Leave 15–30 minute buffers between deep-work blocks to stay realistic.',
    relatedIds: ['tut-goal-tracker', 'tut-study-planner', 'tut-cv-builder'],
    keywords: ['daily planner', 'schedule', 'time blocking', 'tasks', 'productivity'],
  },
  {
    id: 'tut-goal-tracker',
    toolId: 'goal-tracker',
    title: 'Goal Tracker',
    category: 'career',
    categoryLabel: 'Career & Productivity',
    summary: 'Break long-term personal or career goals into milestones and measurable progress.',
    whatItDoes:
      'Tracks goal categories, target dates, progress percentages, and action milestones inside your Personal Workspace.',
    whenToUse:
      'Use for quarterly career targets, fitness goals, certification prep, or business revenue targets.',
    howToOpen: 'Open Categories → Career & Productivity → Goal Tracker.',
    diagramSteps: ['Define Goal', 'Add Milestones', 'Track Completion %'],
    steps: [
      'Open Goal Tracker from Career & Productivity.',
      'Click New Goal and enter a clear title, category, and target deadline.',
      'Break the goal into smaller actionable milestones.',
      'Update progress or mark milestones completed as you advance.',
    ],
    howToSave:
      'Goals save automatically to Workspace and sync across signed-in devices.',
    tips: [
      'Pair long-term goals with Daily Planner so weekly milestones turn into daily habits.',
    ],
    warning:
      'Avoid vague goals like "Get better"—set concrete targets with dates.',
    relatedIds: ['tut-daily-planner', 'tut-study-planner', 'tut-cv-builder'],
    keywords: ['goal', 'tracker', 'milestone', 'target', 'progress', 'career'],
  },

  // SOCIAL MEDIA (3)
  {
    id: 'tut-caption-generator',
    toolId: 'caption-generator',
    title: 'Caption Generator',
    category: 'social',
    categoryLabel: 'Social Media',
    summary: 'Generate engaging social captions, hooks, and calls-to-action tailored to your topic.',
    whatItDoes:
      'Produces structured social post captions across tones (informative, conversational, promotional, inspirational) with customizable calls-to-action.',
    whenToUse:
      'Use when writing captions for Instagram, TikTok, LinkedIn, YouTube Shorts, or product launches.',
    howToOpen:
      'Open Categories → Writing & Language → Caption Generator (or Social Media Tools for Instagram/TikTok Caption Generators).',
    diagramSteps: ['Describe Post Topic', 'Pick Tone & Platform', 'Copy or Save'],
    steps: [
      'Open Caption Generator (or Instagram / TikTok Caption Generator in Social Media Tools).',
      'Enter your topic, audience, and optional call-to-action.',
      'Select your desired tone and generate caption variations.',
      'Tweak wording directly, copy to clipboard, or save inside your Content Workspace.',
    ],
    howToSave:
      'Click Copy Caption for immediate posting or Save to keep reusable drafts inside Social Media Workspace.',
    tips: [
      'Put your strongest hook in the first 10 words before the platform "See more" cutoff.',
    ],
    warning:
      'Always personalize generated captions with authentic brand details before publishing.',
    relatedIds: ['tut-hashtag-generator', 'tut-content-calendar', 'tut-poster-maker'],
    keywords: ['caption', 'instagram', 'tiktok', 'social media', 'post', 'copywriting'],
  },
  {
    id: 'tut-hashtag-generator',
    toolId: 'social-hashtag-generator',
    title: 'Hashtag Generator',
    category: 'social',
    categoryLabel: 'Social Media',
    summary: 'Build balanced sets of niche, community, and broad hashtags for better reach.',
    whatItDoes:
      'Generates organized hashtag groups tailored to your topic and social platform without clutter.',
    whenToUse:
      'Use alongside Caption Generator before scheduling Reels, posts, Shorts, or LinkedIn updates.',
    howToOpen: 'Open Categories → Social Media Tools → Social Media Hashtag Generator.',
    diagramSteps: ['Enter Niche Topic', 'Select Platform', 'Copy Clean Tag Set'],
    steps: [
      'Open Social Media Hashtag Generator from Social Media Tools.',
      'Type your post topic, industry, or location keyword.',
      'Choose target platform and review niche vs broad hashtag sets.',
      'Click Copy Hashtags or save the tag set to your Social Workspace folder.',
    ],
    howToSave:
      'Copy formatted hashtags directly or save reusable sets for future campaigns.',
    tips: [
      'Combine 3–5 specific niche tags with 2–3 broader discovery tags instead of copying 30 generic tags.',
    ],
    warning:
      'Avoid irrelevant trending tags—platforms prioritize topic relevance.',
    relatedIds: ['tut-caption-generator', 'tut-content-calendar'],
    keywords: ['hashtag', 'tags', 'reach', 'social media', 'instagram', 'tiktok'],
  },
  {
    id: 'tut-content-calendar',
    toolId: 'content-calendar-maker',
    title: 'Content Calendar Maker',
    category: 'social',
    categoryLabel: 'Social Media',
    summary: 'Plan weekly and monthly social posts by platform, status, and publish date.',
    whatItDoes:
      'Organizes upcoming social media posts with platform labels, drafts, publish dates, and draft/scheduled statuses.',
    whenToUse:
      'Use weekly or monthly to keep consistent posting schedules across channels.',
    howToOpen: 'Open Categories → Social Media Tools → Content Calendar Maker.',
    diagramSteps: ['Pick Date & Platform', 'Attach Caption Draft', 'Track Status'],
    steps: [
      'Open Content Calendar Maker under Social Media Tools.',
      'Create a new post entry with title, platform, planned date, and status.',
      'Paste captions or hashtags from Caption Generator and Hashtag Generator.',
      'Update post status from Draft to Scheduled or Published as you go.',
    ],
    howToSave:
      'Calendar posts save locally in guest mode and sync to Firebase Firestore when signed in.',
    tips: [
      'Batch-plan 1–2 weeks of posts in one focused session using reusable content themes.',
    ],
    warning:
      'Content Calendar Maker organizes your schedule and drafts—publish posts directly inside each social platform.',
    relatedIds: ['tut-caption-generator', 'tut-hashtag-generator', 'tut-poster-maker'],
    keywords: ['content calendar', 'schedule', 'social media', 'posts', 'planner'],
  },

  // EDUCATION & STUDY (4)
  {
    id: 'tut-english-learning',
    toolId: 'english-learning-centre',
    title: 'English Learning Centre',
    category: 'study',
    categoryLabel: 'Education & Study',
    summary: 'Practice structured English grammar, reading, vocabulary, and everyday lessons.',
    whatItDoes:
      'Delivers guided English lessons, interactive grammar exercises, reading comprehension passages, and progress tracking.',
    whenToUse:
      'Use daily to strengthen grammar accuracy, workplace writing, and reading confidence.',
    howToOpen: 'Open Categories → Education & Study → English Learning Centre.',
    diagramSteps: ['Choose Lesson Level', 'Complete Exercises', 'Track Mastery'],
    steps: [
      'Open English Learning Centre under Education & Study.',
      'Browse Beginner, Intermediate, or Advanced grammar and usage lessons.',
      'Read explanations and examples, then complete the interactive check questions.',
      'Mark completed lessons and bookmark favourites for quick review.',
    ],
    howToSave:
      'Lesson completion, streaks, and scores save automatically and sync to your account when signed in.',
    tips: [
      'Complete 1 short lesson + 1 reading passage per day to build steady momentum.',
    ],
    warning:
      'Combine lesson rules with Vocabulary Trainer and LifeHub AI writing feedback for faster fluency.',
    relatedIds: ['tut-vocabulary-trainer', 'tut-flashcards', 'tut-study-planner'],
    keywords: ['english', 'grammar', 'reading', 'lessons', 'learn english', 'study'],
  },
  {
    id: 'tut-flashcards',
    toolId: 'flashcards',
    title: 'Flashcard Creator',
    category: 'study',
    categoryLabel: 'Education & Study',
    summary: 'Create active-recall flashcard decks with front prompts, back answers, and shuffle mode.',
    whatItDoes:
      'Lets you build custom study decks (with optional card images), flip cards in quiz mode, and rate recall confidence.',
    whenToUse:
      'Use for exam definitions, language vocabulary, anatomy/science terms, and formulas.',
    howToOpen: 'Open Categories → Education & Study → Flashcard Creator.',
    diagramSteps: ['Create Deck', 'Add Q&A Cards', 'Practice Recall'],
    steps: [
      'Open Flashcard Creator under Education & Study.',
      'Select a starter deck or click New Deck and give it a subject and title.',
      'Add concise Front prompts and clear Back explanations.',
      'Start Study Mode, flip each card to self-test, and mark cards Mastered or Needs Review.',
    ],
    howToSave:
      'Custom decks save locally and sync to Firebase Firestore when signed in.',
    tips: [
      'Keep each card focused on one question or definition for faster active recall.',
    ],
    warning:
      'Avoid pasting full textbook paragraphs onto a single card—split big topics into multiple cards.',
    relatedIds: ['tut-study-planner', 'tut-vocabulary-trainer', 'tut-english-learning'],
    keywords: ['flashcards', 'deck', 'active recall', 'memorize', 'exam', 'study'],
  },
  {
    id: 'tut-study-planner',
    toolId: 'study-planner',
    title: 'Study Planner',
    category: 'study',
    categoryLabel: 'Education & Study',
    summary: 'Plan chapter revision goals, weekly timetables, and logged study minutes.',
    whatItDoes:
      'Organizes study goals by subject, chapter deadlines, estimated vs logged study minutes, and revision notes.',
    whenToUse:
      'Use before exams, semester projects, or certification study schedules.',
    howToOpen: 'Open Categories → Education & Study → Study Planner.',
    diagramSteps: ['Add Subject Goal', 'Set Chapter Dates', 'Log Study Time'],
    steps: [
      'Open Study Planner under Education & Study.',
      'Add your subjects, chapters/topics, target due dates, and estimated study minutes.',
      'Log actual study time after each revision block and tick completed chapters.',
      'Pair Study Planner with Study Timetable Maker and Exam Countdown for automatic reminders.',
    ],
    howToSave:
      'Study tasks and logged minutes save automatically and sync when signed in.',
    tips: [
      'Break large syllabus chapters into 30–45 minute revision chunks.',
    ],
    warning:
      'Review overdue deadlines weekly and adjust durations realistically instead of cramming.',
    relatedIds: ['tut-flashcards', 'tut-english-learning', 'tut-daily-planner'],
    keywords: ['study planner', 'revision', 'timetable', 'exam', 'homework', 'education'],
  },
  {
    id: 'tut-vocabulary-trainer',
    toolId: 'vocabulary-trainer',
    title: 'Vocabulary Trainer',
    category: 'study',
    categoryLabel: 'Education & Study',
    summary: 'Expand academic, business, and everyday vocabulary with definitions and quizzes.',
    whatItDoes:
      'Teaches word meanings, part of speech, usage sentences, difficulty tagging, and interactive recall checks.',
    whenToUse:
      'Use to strengthen writing clarity, TOEFL/IELTS prep, or professional communication.',
    howToOpen: 'Open Categories → Education & Study → Vocabulary Trainer.',
    diagramSteps: ['Pick Word Set', 'Review Context', 'Quiz Mastery'],
    steps: [
      'Open Vocabulary Trainer from Education & Study.',
      'Browse words by level or focus on your Difficult / Favourite word lists.',
      'Study example sentences and mark words Learned once confident.',
      'Run a quick recall quiz to reinforce retention.',
    ],
    howToSave:
      'Learned, difficult, and favourite word progress saves automatically and syncs to your account.',
    tips: [
      'Try writing one original sentence using each newly learned word to lock it into memory.',
    ],
    warning:
      'Focus on 5–10 useful words per session rather than memorizing dozens without context.',
    relatedIds: ['tut-english-learning', 'tut-flashcards', 'tut-study-planner'],
    keywords: ['vocabulary', 'words', 'definitions', 'english', 'study', 'quiz'],
  },

  // GRAPHIC DESIGN (3)
  {
    id: 'tut-logo-maker',
    toolId: 'logo-maker',
    title: 'Logo Maker',
    category: 'design',
    categoryLabel: 'Graphic Design',
    summary: 'Design crisp brand logos with icons, geometric shapes, palettes, and PNG/SVG export.',
    whatItDoes:
      'Provides a full layered Graphic Design canvas preconfigured for brand logos with typography controls, icons, shapes, and background options.',
    whenToUse:
      'Use when creating a logo for a new business, YouTube channel, community club, or app.',
    howToOpen: 'Open Categories → Graphic Design → Logo Maker.',
    diagramSteps: ['Pick Logo Template', 'Edit Name & Icon', 'Export PNG / Save'],
    steps: [
      'Open Logo Maker from Graphic Design.',
      'Choose a starter template or start from a square canvas.',
      'Double-click text to enter your brand name and customize fonts, colours, and shapes.',
      'Toggle a clean or transparent canvas background when exporting logo marks.',
      'Click Download PNG/SVG or Save Design to keep the editable project in Workspace → My Designs.',
    ],
    howToSave:
      'Save editable designs into Workspace → My Designs and download high-resolution PNG exports.',
    tips: [
      'Test your logo in both dark and light backgrounds to guarantee clear contrast everywhere.',
    ],
    warning:
      'Keep small subtext legible—minimal icon + strong wordmark scales best on mobile screens.',
    relatedIds: ['tut-business-card', 'tut-poster-maker', 'tut-business-name'],
    keywords: ['logo', 'brand', 'icon', 'graphic design', 'svg', 'png'],
  },
  {
    id: 'tut-poster-maker',
    toolId: 'poster-flyer-maker',
    title: 'Poster Maker',
    category: 'design',
    categoryLabel: 'Graphic Design',
    summary: 'Design promotional posters and event flyers with layered typography and high-res export.',
    whatItDoes:
      'Provides customizable poster and flyer layouts (portrait, square, landscape) with multi-layer text, shapes, uploaded photos, and templates.',
    whenToUse:
      'Use for workshops, church/community announcements, sales promotions, and social event flyers.',
    howToOpen: 'Open Categories → Graphic Design → Poster Maker.',
    diagramSteps: ['Choose Poster Size', 'Customize Layout', 'Export High-Res'],
    steps: [
      'Launch Poster Maker from Graphic Design.',
      'Pick an event/promotional template or select poster aspect ratio (e.g., 4:5 or A4).',
      'Edit headline, date/venue details, colours, and optional uploaded images.',
      'Preview spacing and alignment, then export your finished poster.',
    ],
    howToSave:
      'Download finished PNG/JPG graphics or click Save Design to edit later in Workspace → My Designs.',
    tips: [
      'Use one bold focal headline, clear date/location info, and plenty of breathing room.',
    ],
    warning:
      'Keep key text away from canvas edges so printing or social cropping never clips letters.',
    relatedIds: ['tut-logo-maker', 'tut-business-card', 'tut-caption-generator'],
    keywords: ['poster', 'flyer', 'event', 'graphic design', 'banner', 'print'],
  },
  {
    id: 'tut-business-card',
    toolId: 'business-card-designer',
    title: 'Business Card Designer',
    category: 'design',
    categoryLabel: 'Graphic Design',
    summary: 'Create print-ready front/back style business cards with brand colours and contact info.',
    whatItDoes:
      'Builds crisp standard-ratio business cards with custom logos, typography, contact blocks, and downloadable print exports.',
    whenToUse:
      'Use before networking events, trade shows, client meetings, or local print shop orders.',
    howToOpen: 'Open Categories → Graphic Design → Business Card Designer.',
    diagramSteps: ['Pick Card Layout', 'Add Contact Info', 'Export Card'],
    steps: [
      'Open Business Card Designer under Graphic Design.',
      'Select a clean dark, light, or gradient business card starter template.',
      'Update your name, job title, phone, email, website, and optional brand icon.',
      'Check alignment and contrast, save to My Designs, and export high-resolution PNG.',
    ],
    howToSave:
      'Download high-resolution image exports and save editable templates in Workspace → My Designs.',
    tips: [
      'Pair your card with QR Code Studio so contacts can scan straight to your website or portfolio.',
    ],
    warning:
      'Double-check phone digits and email spelling at 100% zoom before sending to print.',
    relatedIds: ['tut-logo-maker', 'tut-poster-maker', 'tut-qr-generator'],
    keywords: ['business card', 'contact card', 'print', 'branding', 'design'],
  },

  // PDF & DOCUMENT TOOLS (4)
  {
    id: 'tut-pdf-merger',
    toolId: 'pdf-merger',
    title: 'PDF Merger',
    category: 'pdf',
    categoryLabel: 'PDF & Document Tools',
    summary: 'Combine multiple PDF documents into one ordered PDF file inside your browser.',
    whatItDoes:
      'Merges two or more PDF files locally using client-side PDF processing without uploading private contracts or forms.',
    whenToUse:
      'Use when combining a CV with certificates, bundling receipts, or assembling multi-part reports.',
    howToOpen: 'Open Categories → PDF & Document Tools → PDF Merger.',
    diagramSteps: ['Add PDF Files', 'Arrange Order', 'Download Merged PDF'],
    steps: [
      'Open PDF Merger under PDF & Document Tools.',
      'Select or drop two or more PDF files from your device.',
      'Use the reorder controls to set the exact sequence of documents.',
      'Click Merge & Download PDF to save the combined file.',
    ],
    howToSave:
      'Your newly combined PDF downloads straight to your Downloads folder and can be logged in Workspace → My Documents.',
    tips: [
      'Original source PDFs are never overwritten—you always receive a fresh merged copy.',
    ],
    warning:
      'Password-protected PDFs must be unlocked with PDF Unlocker before merging.',
    relatedIds: ['tut-pdf-splitter', 'tut-pdf-compressor', 'tut-pdf-to-word'],
    keywords: ['pdf merger', 'combine pdf', 'join pdf', 'documents'],
  },
  {
    id: 'tut-pdf-splitter',
    toolId: 'pdf-splitter',
    title: 'PDF Splitter',
    category: 'pdf',
    categoryLabel: 'PDF & Document Tools',
    summary: 'Extract specific pages or split large PDFs into clean smaller files locally.',
    whatItDoes:
      'Splits a multi-page PDF by page ranges or individual pages completely inside browser memory.',
    whenToUse:
      'Use when pulling just signed pages, individual chapters, or specific invoices out of a large packet.',
    howToOpen: 'Open Categories → PDF & Document Tools → PDF Splitter.',
    diagramSteps: ['Drop PDF File', 'Pick Page Range', 'Export Selected Pages'],
    steps: [
      'Open PDF Splitter under PDF & Document Tools.',
      'Upload the source PDF document to inspect its total page count.',
      'Enter the page numbers or ranges you want to split out (e.g., 1-3, 5).',
      'Click Split & Download to export your new PDF file(s).',
    ],
    howToSave:
      'Download extracted PDFs straight to your device or store records in My Documents.',
    tips: [
      'Use PDF Viewer & Reader or PDF Page Organizer if you want to preview thumbnails before splitting.',
    ],
    warning:
      'Verify entered page numbers do not exceed the document total page count.',
    relatedIds: ['tut-pdf-merger', 'tut-pdf-compressor', 'tut-pdf-to-word'],
    keywords: ['pdf splitter', 'extract pages', 'split pdf', 'pages'],
  },
  {
    id: 'tut-pdf-compressor',
    toolId: 'pdf-compressor',
    title: 'PDF Compressor',
    category: 'pdf',
    categoryLabel: 'PDF & Document Tools',
    summary: 'Reduce bulky PDF file sizes so forms and portals accept your uploads.',
    whatItDoes:
      'Optimizes PDF streams and embedded page visuals locally to shrink overall megabytes.',
    whenToUse:
      'Use when job portals, government forms, or email attachments reject a PDF for exceeding file-size limits.',
    howToOpen: 'Open Categories → PDF & Document Tools → PDF Compressor.',
    diagramSteps: ['Select Large PDF', 'Choose Compression', 'Download Compact PDF'],
    steps: [
      'Open PDF Compressor from PDF & Document Tools.',
      'Upload the oversized PDF from your device.',
      'Select your preferred compression preset (Balanced or Compact).',
      'Check the size reduction summary and download the compressed PDF.',
    ],
    howToSave:
      'Click Download Compressed PDF to save the lighter copy while preserving your original PDF.',
    tips: [
      'Scanned photo-heavy PDFs see the largest size savings with Compact mode.',
    ],
    warning:
      'Always open and visually inspect compressed PDFs before submitting official legal or visa forms.',
    relatedIds: ['tut-pdf-merger', 'tut-pdf-splitter', 'tut-cv-builder'],
    keywords: ['pdf compressor', 'reduce pdf', 'shrink pdf', 'size limit'],
  },
  {
    id: 'tut-pdf-to-word',
    toolId: 'pdf-to-word',
    title: 'PDF to Word Converter',
    category: 'pdf',
    categoryLabel: 'PDF & Document Tools',
    summary: 'Extract editable text from PDF files into a clean Word (.docx) or text document.',
    whatItDoes:
      'Reads text layers inside PDFs locally in your browser and exports structured editable Word/DOCX files.',
    whenToUse:
      'Use when you need to edit wording from a text-based PDF report, letter, or template.',
    howToOpen: 'Open Categories → PDF & Document Tools → PDF to Word Converter.',
    diagramSteps: ['Upload PDF', 'Extract Text Layers', 'Download DOCX'],
    steps: [
      'Open PDF to Word Converter from PDF & Document Tools.',
      'Choose a text-based PDF document from your device.',
      'Let the browser parse pages and preview extracted text.',
      'Click Download Word (.docx) to open and edit in Word, Google Docs, or LibreOffice.',
    ],
    howToSave:
      'Downloads a .docx file directly to your device and can be logged inside Workspace → My Documents.',
    tips: [
      'Best results come from digitally created PDFs that contain selectable text.',
    ],
    warning:
      'Image-only scanned PDFs without embedded text layers may produce empty text unless OCRed externally.',
    relatedIds: ['tut-pdf-merger', 'tut-pdf-compressor', 'tut-pdf-splitter'],
    keywords: ['pdf to word', 'docx', 'convert pdf', 'editable'],
  },

  // WALLPAPER STUDIO (4)
  {
    id: 'tut-phone-wallpaper',
    toolId: 'phone-wallpaper-maker',
    title: 'Phone Wallpaper Maker',
    category: 'wallpaper',
    categoryLabel: 'Wallpaper Studio',
    summary: 'Create crisp 9:16 mobile lock-screen and home-screen wallpapers with gradients or quotes.',
    whatItDoes:
      'Preconfigures Wallpaper Studio at vertical mobile dimensions (1080×1920 / 4K portrait) with gradients, patterns, lighting, uploaded photos, and typography.',
    whenToUse:
      'Use to craft custom phone lock screens, minimalist gradients, or photo collages sized for smartphones.',
    howToOpen: 'Open Categories → Wallpaper Studio → Phone Wallpaper Maker.',
    diagramSteps: ['Pick Phone Preset', 'Style Layers & Glow', 'Export PNG / JPG'],
    steps: [
      'Launch Phone Wallpaper Maker from Wallpaper Studio.',
      'Confirm vertical 9:16 mobile dimensions or select an exact phone resolution.',
      'Customize gradient stops, lighting glow, patterns, uploaded photos, or text layers.',
      'Keep important text slightly below the top lock-screen clock area and export PNG/JPG.',
    ],
    howToSave:
      'Download PNG/JPG straight to your phone or save the editable design to Workspace → My Designs.',
    tips: [
      'Use dark midnight tones near the top if your phone lock-screen clock uses white digits.',
    ],
    warning:
      'Leave top 15–20% uncluttered for lock-screen time and notification icons.',
    relatedIds: ['tut-desktop-wallpaper', 'tut-gradient-wallpaper', 'tut-quote-wallpaper'],
    keywords: ['phone wallpaper', 'mobile', 'lock screen', '9:16', 'wallpaper studio'],
  },
  {
    id: 'tut-desktop-wallpaper',
    toolId: 'desktop-wallpaper-maker',
    title: 'Desktop Wallpaper Maker',
    category: 'wallpaper',
    categoryLabel: 'Wallpaper Studio',
    summary: 'Design 16:9 Full HD, QHD, and 4K widescreen desktop and laptop wallpapers.',
    whatItDoes:
      'Configures widescreen desktop aspect ratios (1920×1080, 2560×1440, 3840×2160) with multi-layer graphics and colour accents.',
    whenToUse:
      'Use for clean workstation backdrops, dual-monitor aesthetics, or branded office desktops.',
    howToOpen: 'Open Categories → Wallpaper Studio → Desktop Wallpaper Maker.',
    diagramSteps: ['Set 16:9 / 4K Size', 'Design Backdrop', 'Download Widescreen'],
    steps: [
      'Open Desktop Wallpaper Maker inside Wallpaper Studio.',
      'Select Full HD, 2K, or 4K widescreen output resolution.',
      'Blend gradients, geometric accents, lighting orbs, or inspirational quotes.',
      'Click Download Wallpaper or Save Design to reopen from Workspace.',
    ],
    howToSave:
      'Exports full-resolution PNG/JPG files locally and syncs saved design JSON to signed-in Workspace.',
    tips: [
      'Place text or focal elements on the right or center so left-side desktop icons stay easy to read.',
    ],
    warning:
      'Choose 4K (3840×2160) when designing for external Retina or 4K monitors.',
    relatedIds: ['tut-phone-wallpaper', 'tut-gradient-wallpaper', 'tut-quote-wallpaper'],
    keywords: ['desktop wallpaper', '4k', '16:9', 'monitor', 'laptop', 'widescreen'],
  },
  {
    id: 'tut-gradient-wallpaper',
    toolId: 'gradient-wallpaper-maker',
    title: 'Gradient Wallpaper Maker',
    category: 'wallpaper',
    categoryLabel: 'Wallpaper Studio',
    summary: 'Craft silky smooth multi-stop gradients, mesh glows, and colour themes for any screen.',
    whatItDoes:
      'Focuses Wallpaper Studio on multi-stop linear/radial gradients, grain texture, and ambient lighting blends.',
    whenToUse:
      'Use when you want distraction-free minimalist backgrounds that keep app icons sharp.',
    howToOpen: 'Open Categories → Wallpaper Studio → Gradient Wallpaper Maker.',
    diagramSteps: ['Pick Colour Stops', 'Tune Angle & Grain', 'Export Crisp File'],
    steps: [
      'Open Gradient Wallpaper Maker from Wallpaper Studio.',
      'Choose a curated palette (or enter your own brand hex colours).',
      'Adjust gradient angle, glow intensity, and optional subtle noise grain to avoid banding.',
      'Select phone or desktop dimensions and export high-quality PNG.',
    ],
    howToSave:
      'Download PNG locally or Save Design inside Workspace → My Designs.',
    tips: [
      'Adding a tiny bit (2–4%) of subtle grain eliminates colour banding on large dark monitors.',
    ],
    warning:
      'Avoid placing two bright neon shades directly behind white app icon labels.',
    relatedIds: ['tut-phone-wallpaper', 'tut-desktop-wallpaper', 'tut-quote-wallpaper'],
    keywords: ['gradient', 'mesh', 'minimalist', 'wallpaper', 'colours'],
  },
  {
    id: 'tut-quote-wallpaper',
    toolId: 'quote-wallpaper-maker',
    title: 'Quote Wallpaper Maker',
    category: 'wallpaper',
    categoryLabel: 'Wallpaper Studio',
    summary: 'Turn favourite quotes, reminders, or study affirmations into clean typographic wallpapers.',
    whatItDoes:
      'Pairs Wallpaper Studio typography styling, font presets, alignment, and backdrop contrast scrims with mobile or desktop export.',
    whenToUse:
      'Use to keep a daily focus mantra, study goal, or favourite quote on your lock screen.',
    howToOpen: 'Open Categories → Wallpaper Studio → Quote Wallpaper Maker.',
    diagramSteps: ['Type Quote & Author', 'Style Typography', 'Export Wallpaper'],
    steps: [
      'Open Quote Wallpaper Maker from Wallpaper Studio.',
      'Enter your quote text and optional author attribution.',
      'Pick a clean serif or geometric sans font, text colour, and backdrop gradient or photo.',
      'Adjust padding and line height for balanced breathing room, then download.',
    ],
    howToSave:
      'Download PNG/JPG directly to your device or save the editable project to Workspace → My Designs.',
    tips: [
      'Keep quotes under 20 words for effortless glanceability on phone lock screens.',
    ],
    warning:
      'Increase backdrop darkness or scrim opacity if putting white quote text over bright photography.',
    relatedIds: ['tut-phone-wallpaper', 'tut-desktop-wallpaper', 'tut-gradient-wallpaper'],
    keywords: ['quote', 'typography', 'affirmation', 'lock screen', 'wallpaper'],
  },

  // ADDITIONAL EXISTING TOOLS (3)
  {
    id: 'tut-qr-generator',
    toolId: 'qr-generator',
    title: 'QR Code Studio & Scanner',
    category: 'utilities',
    categoryLabel: 'Business & Everyday Tools',
    summary: 'Generate crisp scannable QR codes for URLs, Wi-Fi, contacts, or scan QR images.',
    whatItDoes:
      'Creates customizable QR codes locally (URL, text, email, phone, Wi-Fi) with colour customization and PNG/SVG export, plus local QR decoding.',
    whenToUse:
      'Use on flyers, menus, business cards, event posters, or classroom links.',
    howToOpen: 'Open Categories → Business Tools → QR Code Studio & Scanner.',
    diagramSteps: ['Enter URL or Data', 'Style QR Contrast', 'Download PNG / SVG'],
    steps: [
      'Launch QR Code Studio & Scanner.',
      'Select QR type (URL, Plain Text, Email, Phone, or Wi-Fi) and type your destination.',
      'Customize foreground/background colours—keep foreground significantly darker than background.',
      'Test scanning with your phone camera and download crisp PNG or SVG.',
    ],
    howToSave:
      'Click Download PNG or SVG directly to your device.',
    tips: [
      'Vector SVG QR codes scale cleanly to any poster or banner size without pixelation.',
    ],
    warning:
      'Never invert QR colours to light dots on a dark background without testing multiple camera scanners first.',
    relatedIds: ['tut-business-card', 'tut-poster-maker', 'tut-invoice-generator'],
    keywords: ['qr', 'barcode', 'scanner', 'link', 'wifi', 'flyer'],
  },
  {
    id: 'tut-json-formatter',
    toolId: 'json-formatter',
    title: 'JSON Formatter',
    category: 'utilities',
    categoryLabel: 'Developer & Website Tools',
    summary: 'Validate, pretty-print, minify, and inspect JSON payloads safely in browser.',
    whatItDoes:
      'Parses JSON locally, flags exact syntax errors, formats with clean indentation, minifies for compact transport, and copies clean output.',
    whenToUse:
      'Use when debugging API responses, checking config files, or formatting structured data.',
    howToOpen: 'Open Categories → Developer & Website Tools → JSON Formatter.',
    diagramSteps: ['Paste Raw JSON', 'Validate & Format', 'Copy Clean JSON'],
    steps: [
      'Open JSON Formatter under Developer & Website Tools.',
      'Paste or type raw JSON into the input editor.',
      'Click Format / Beautify (or Minify) to validate syntax and re-indent immediately.',
      'Review any line/column error hints if invalid, or copy formatted JSON.',
    ],
    howToSave:
      'Copy formatted JSON straight to clipboard or save as a local file where supported.',
    tips: [
      'Trailing commas and single quotes are invalid in standard JSON—JSON Formatter pinpoints them quickly.',
    ],
    warning:
      'Avoid pasting live production secrets or private credentials when sharing screenshots.',
    relatedIds: ['tut-scientific-calculator', 'tut-caption-generator'],
    keywords: ['json', 'formatter', 'developer', 'minify', 'validate', 'api'],
  },
  {
    id: 'tut-scientific-calculator',
    toolId: 'scientific-calculator',
    title: 'Scientific Calculator',
    category: 'utilities',
    categoryLabel: 'Everyday Utility Tools',
    summary: 'Compute trigonometry, exponents, roots, logarithms, and inspect calculation history.',
    whatItDoes:
      'Runs full scientific expressions with DEG/RAD angle modes, memory keys, keyboard entry, and reusable history.',
    whenToUse:
      'Use for engineering homework, physics equations, statistics, or multi-step math.',
    howToOpen: 'Open Categories → Everyday Utility Tools → Scientific Calculator.',
    diagramSteps: ['Choose DEG / RAD', 'Enter Expression', 'Copy Result'],
    steps: [
      'Open Scientific Calculator under Everyday Utility Tools.',
      'Toggle between DEG (degrees) and RAD (radians) before running trigonometry.',
      'Use on-screen buttons or type expressions directly from your keyboard.',
      'Review calculation history or copy results cleanly.',
    ],
    howToSave:
      'Calculation history stays accessible during your session and results can be copied in one click.',
    tips: [
      'Keyboard shortcuts (*, /, +, -, parentheses, Enter) speed up long calculations.',
    ],
    warning:
      'Double-check DEG vs RAD mode whenever computing sin, cos, or tan.',
    relatedIds: ['tut-profit-calculator', 'tut-study-planner'],
    keywords: ['calculator', 'scientific', 'math', 'trigonometry', 'deg', 'rad'],
  },
];

export const TROUBLESHOOTING_GUIDES: TroubleshootingGuide[] = [
  {
    id: 'ts-tool-not-opening',
    issue: 'A tool is not opening',
    summary: 'What to check if tapping a tool card shows a blank panel, error boundary, or does not navigate.',
    causes: [
      'Stale browser tab cache after an app update or interrupted network request.',
      'Strict script/privacy browser extension blocking local module loading.',
      'Typing an outdated or mistyped #tool/ URL hash directly.',
    ],
    steps: [
      'Refresh the page once (Ctrl+R or pull down to refresh) so the latest tool bundle loads cleanly.',
      'Open the tool from Categories or Global Search (Ctrl+K) instead of an old bookmark.',
      'If an "Could not load tool" fallback appears, click Go Home or Retry, then note the exact tool name.',
      'If it still fails consistently, report the tool name in Contact & Feedback under "Tool Problem".',
    ],
    actionLabel: 'Report Tool Issue',
    targetHash: '#help?tab=support',
    keywords: ['tool not opening', 'blank', 'broken link', 'not loading', 'error'],
  },
  {
    id: 'ts-slow-loading',
    issue: 'A page is loading slowly',
    summary: 'How to speed up LifeHub on slower connections or low-memory mobile browsers.',
    causes: [
      'Editing very high-resolution images (20MP–40MP) or multi-page PDFs on limited device RAM.',
      'Slow or unstable Wi-Fi / mobile data slowing initial page assets or Google fonts.',
      'Many heavy browser tabs open simultaneously.',
    ],
    steps: [
      'Close unused browser tabs before opening heavy Canvas or PDF tools.',
      'For large camera photos, run Image Resizer first to scale down to needed dimensions (e.g., 1920px or 2560px).',
      'Wait for initial assets to cache—once loaded, local browser tools run offline without network latency.',
      'Check your internet status badge if loading cloud-synced Workspace lists.',
    ],
    actionLabel: 'Open Image Resizer',
    targetHash: '#tool/image-resizer',
    keywords: ['slow', 'lag', 'freeze', 'performance', 'memory', 'loading slowly'],
  },
  {
    id: 'ts-image-upload',
    issue: 'An image is not uploading',
    summary: 'Resolve unsupported file formats, zero-byte files, or large photo memory limits.',
    causes: [
      'Unsupported camera raw formats (HEIC, CR2, NEF, DNG) that browsers cannot decode natively.',
      'File size exceeding practical mobile browser memory or Workspace 25 MB cloud file limit.',
      'Damaged/corrupted download or dragging a shortcut instead of the actual image file.',
    ],
    steps: [
      'Verify the file extension is standard JPG, PNG, WebP, GIF, or SVG.',
      'If your phone saves HEIC photos, convert or export as JPG/PNG first before opening.',
      'Keep files uploaded to Workspace Cloud Storage at or below 25 MB.',
      'Try selecting the image via the file picker button instead of drag-and-drop if your OS blocks drop events.',
    ],
    actionLabel: 'Open Image Converter',
    targetHash: '#tool/image-converter',
    keywords: ['image not uploading', 'upload', 'heic', 'jpg', 'png', 'format', 'file size'],
  },
  {
    id: 'ts-download-failing',
    issue: 'A download is not working',
    summary: 'Fix blocked browser downloads, missing files, or cut-off Print-to-PDF exports.',
    causes: [
      'Browser blocking automatic file downloads or multiple simultaneous downloads.',
      'Full device storage or restricted embedded webview (in-app browser inside WhatsApp/Instagram).',
      'Browser Print-to-PDF headers/footers or disabled "Background graphics" clipping CV/Invoice styling.',
    ],
    steps: [
      'If inside an in-app browser (such as social media webviews), tap "Open in Chrome / Safari" and export again.',
      'Allow Downloads when your browser asks permission at the top or bottom bar.',
      'For Print-to-PDF tools (CV Builder, Invoice Generator), check "Background graphics" ON and "Headers and footers" OFF.',
      'Check your device default Downloads folder—browser downloads save there automatically without prompts on some devices.',
    ],
    keywords: ['download', 'export', 'pdf', 'not working', 'missing file', 'print'],
  },
  {
    id: 'ts-document-not-saving',
    issue: 'A document is not saving',
    summary: 'Ensure drafts and files save reliably in Workspace, My Documents, and local storage.',
    causes: [
      'Missing required title or empty content fields.',
      'Private/Incognito browsing wiping localStorage/IndexedDB or blocking storage quota.',
      'Attempting cloud upload in Workspace Storage while in Guest Mode or exceeding 25 MB.',
    ],
    steps: [
      'Verify required fields (like Document Title or Project Name) are filled in cleanly.',
      'Avoid Private/Incognito windows for long-term local drafts since browsers clear guest data when closing tabs.',
      'Sign in with a verified Google account to persist drafts, folders, and documents into Firebase Cloud.',
      'Check available storage inside Workspace → Cloud Storage and keep uploaded files ≤ 25 MB.',
    ],
    actionLabel: 'Open Workspace',
    targetHash: '#workspace',
    keywords: ['not saving', 'save', 'document', 'lost draft', 'storage', 'quota'],
  },
  {
    id: 'ts-cloud-sync',
    issue: 'Cloud synchronization is failing',
    summary: 'Diagnose "Offline", "Pending Sync", or "Sync Attention Needed" states safely.',
    causes: [
      'Temporary loss of internet connection (pending writes queue automatically offline).',
      'Signed-in Google account email not yet verified or session expired.',
      'Daily Firestore quota or network firewall blocking *.googleapis.com requests.',
    ],
    steps: [
      'Confirm your device has active internet access (turn off Airplane Mode or test another page).',
      'Open Profile → Account & Security to confirm your email shows Verified.',
      'Open Profile → Cloud Sync and click "Sync Now" to flush queued edits.',
      'Do not clear browser site data while changes are queued—local copies stay safe until sync completes.',
    ],
    actionLabel: 'Open Profile & Cloud Sync',
    targetHash: '#profile',
    keywords: ['cloud sync', 'synchronization', 'offline', 'sync now', 'firebase', 'firestore'],
  },
  {
    id: 'ts-sign-in-failed',
    issue: 'Sign-in is unsuccessful',
    summary: 'Troubleshoot Google Sign-In popup blockers, cookies, or mobile redirect loops.',
    causes: [
      'Browser or privacy blocker automatically closing the Google Sign-In popup window.',
      'Third-party cookies/storage blocked in strict privacy mode or iframe preview.',
      'Closing the Google consent tab before authentication completes.',
    ],
    steps: [
      'Look for a blocked-popup icon in your browser address bar and allow popups for this site.',
      'When the Sign-In modal offers "Continue with Redirect Sign-In", click it—this bypasses popup blockers.',
      'Check that third-party cookies / site storage are allowed for authentication.',
      'If stuck in an embedded app viewer, open LifeHub directly in Chrome, Safari, Firefox, or Edge.',
    ],
    actionLabel: 'Open Sign In',
    targetHash: '#login',
    keywords: ['sign in', 'login', 'google auth', 'popup', 'redirect', 'account'],
  },
  {
    id: 'ts-ai-not-responding',
    issue: 'The AI Assistant is not responding',
    summary: 'Understand server API configuration vs busy upstream Gemini errors.',
    causes: [
      'No server-side GEMINI_API_KEY secret configured yet (indicated by "API Key Not Configured").',
      'Temporary high demand (503) or timeout on the upstream Gemini service.',
      'Extremely long pasted text exceeding prompt limits or interrupted network connection.',
    ],
    steps: [
      'Check the status text at the top of LifeHub AI Assistant (#assistant): if it says "API Key Not Configured", the app host must add GEMINI_API_KEY under Settings > Secrets.',
      'If you see "Gemini servers are temporarily busy" or a timeout error, wait a few seconds and click Retry.',
      'If streaming pauses mid-reply, click Stop and shorten or split long pasted prompts.',
      'Remember all 151 LifeHub tools work completely independently even when AI is offline or unconfigured.',
    ],
    actionLabel: 'Open LifeHub AI',
    targetHash: '#assistant',
    keywords: ['ai assistant', 'gemini', 'not responding', 'api key', 'busy', 'retry', 'timeout'],
  },
];

export const HELP_FAQS: HelpFaqItem[] = [
  {
    id: 'faq-create-account',
    category: 'Account & Sign-In',
    q: 'How do I create a LifeHub account?',
    a: 'Click "Sign In" in the top header (or open Profile), switch to the "Create Account" tab, and click "Create Account with Google". Signing in with your Google account automatically creates your LifeHub account—no separate username or password registration form is needed. You can also use every LifeHub tool immediately in Guest Mode without creating an account.',
    actionLabel: 'Create Account',
    targetHash: '#register',
  },
  {
    id: 'faq-sign-in',
    category: 'Account & Sign-In',
    q: 'How do I sign in?',
    a: 'Tap "Sign In" in the top navigation bar or open Profile and choose "Continue with Google". If your browser blocks the popup window, click "Continue with Redirect Sign-In" when prompted inside the sign-in dialog.',
    actionLabel: 'Open Sign In',
    targetHash: '#login',
  },
  {
    id: 'faq-reset-password',
    category: 'Account & Sign-In',
    q: 'How do I reset my password?',
    a: 'LifeHub accounts sign in via Google Authentication, so passwords and 2-Step Verification are managed directly through your Google Account recovery settings (myaccount.google.com). If your Firebase user includes an email/password sign-in credential, you can update your password inside Profile → Account & Security → Password & Sign-In Method.',
    actionLabel: 'Open Account & Security',
    targetHash: '#profile',
  },
  {
    id: 'faq-change-profile',
    category: 'Account & Sign-In',
    q: 'How do I change my profile?',
    a: 'Open Profile from the main navigation bar (or click your profile avatar). While signed in, click "Edit" in Personal Information to update your Display Name, Full Name, or Bio (up to 300 characters), or upload a JPG, PNG, or WebP avatar photo.',
    actionLabel: 'Edit Profile',
    targetHash: '#profile',
  },
  {
    id: 'faq-change-theme',
    category: 'Using Tools',
    q: 'How do I change my theme?',
    a: 'Switch quickly between Light and Dark mode using the theme button in the Footer. For deeper customization—including System Auto mode, Midnight Navy / colour presets, custom hex accents, card styles, backdrop glow, and font scale—open Profile → Appearance.',
    actionLabel: 'Open Appearance Settings',
    targetHash: '#profile',
  },
  {
    id: 'faq-change-language',
    category: 'Using Tools',
    q: 'How do I change the app language?',
    a: 'Click the language button (e.g., EN) in the top header or change your language inside Profile → Preferences. LifeHub supports 10 languages, and selecting Arabic (العربية) automatically switches the layout direction to Right-to-Left (RTL).',
  },
  {
    id: 'faq-save-work',
    category: 'Saving & Workspace',
    q: 'How do I save my work?',
    a: 'Inside creative or document tools (such as CV Builder, Graphic Design Studio, Wallpaper Studio, Writing tools, or LifeHub AI), click Save / Save to Workspace to store editable drafts. Click Download / Export to save finished files (PNG, JPG, PDF, DOCX, SVG, JSON) straight to your device Downloads folder.',
  },
  {
    id: 'faq-cloud-sync',
    category: 'Cloud Synchronization',
    q: 'How does cloud synchronization work?',
    a: 'When signed in with a verified Google account, LifeHub automatically synchronizes your preferences, favourites, pinned tools, projects, tasks, folders, writing drafts, CVs, designs, study decks, AI conversations, and support logs via Firebase Firestore (and Workspace cloud files via Firebase Storage). Local guest items can be merged cleanly anytime via Profile → Cloud Sync → Transfer Local Data.',
    actionLabel: 'Check Cloud Sync',
    targetHash: '#profile',
  },
  {
    id: 'faq-find-saved-docs',
    category: 'Saving & Workspace',
    q: 'How do I find my saved documents?',
    a: 'Open Workspace from the main navigation bar and click My Documents (for PDFs, CVs, letters, business plans, and writing drafts), My Designs (for logos, posters, and wallpapers), My Projects, or My AI Creations. You can also search across all saved items from the Workspace search box or Global Search.',
    actionLabel: 'Open My Documents',
    targetHash: '#workspace?section=documents',
  },
  {
    id: 'faq-use-favourites',
    category: 'Getting Started',
    q: 'How do I use Favourites?',
    a: 'Click the bookmark/heart icon on any tool card to add or remove it from Favourites (#favorites). You can reorder saved favourites, view them on the homepage, or pin up to 8 top tools to your homepage Quick Dock.',
    actionLabel: 'Open Favourites',
    targetHash: '#favorites',
  },
  {
    id: 'faq-delete-project',
    category: 'Saving & Workspace',
    q: 'How do I delete a project?',
    a: 'Open Workspace → My Projects (or Project Planner), locate the project card you want to remove, click Delete, and confirm in the confirmation modal. Deleting a project removes it permanently from your workspace and cloud sync.',
    actionLabel: 'Open My Projects',
    targetHash: '#workspace?section=projects',
  },
  {
    id: 'faq-contact-support',
    category: 'Support & Privacy',
    q: 'How do I contact support?',
    a: 'Open Help Centre → Contact & Feedback (or click Contact Us in the Footer or Profile Support section). Fill in your Name, Email, Issue Category, Subject, and Message, then submit. Signed-in users save requests directly to their encrypted Firebase support log; guest users save locally and can click "Open Email Draft" because automated server email forwarding is not configured.',
    actionLabel: 'Open Contact Form',
    targetHash: '#help?tab=support',
  },
  {
    id: 'faq-offline',
    category: 'Cloud Synchronization',
    q: 'What happens if my internet disconnects while working?',
    a: 'Most LifeHub tools continue working offline inside your browser and store edits locally. Once your connection returns, queued cloud sync updates upload automatically—or you can press Sync Now inside Profile → Cloud Sync.',
  },
  {
    id: 'faq-privacy-files',
    category: 'Support & Privacy',
    q: 'Are my uploaded photos and PDFs sent to external servers?',
    a: 'No. Core image editing, PDF merging/splitting/compressing, QR generation, and calculators execute privately inside browser memory. Files only upload to your private Firebase Storage space if you explicitly upload a file in Workspace Cloud Storage while signed in.',
  },
];
