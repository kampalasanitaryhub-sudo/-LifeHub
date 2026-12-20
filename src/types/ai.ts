export type AICategoryFocus =
  | 'general'
  | 'writing'
  | 'education'
  | 'business'
  | 'productivity'
  | 'technology';

export interface AIRecommendedAction {
  id: string;
  type: 'tool' | 'category';
  label: string;
  reason?: string;
  prefill?: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  recommendedTools?: AIRecommendedAction[];
  error?: string;
}

export interface AIConversation {
  id: string;
  title: string;
  categoryFocus: AICategoryFocus;
  messages: AIMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface AIHandoffContext {
  toolId: string;
  promptText: string;
  sourceLabel: string;
  createdAt: number;
}

export interface AIWelcomeSuggestion {
  id: string;
  prompt: string;
  categoryLabel: string;
  topic: AICategoryFocus;
}

export const AI_WELCOME_SUGGESTIONS: AIWelcomeSuggestion[] = [
  {
    id: 'cv-help',
    prompt: 'Help me write a professional CV.',
    categoryLabel: 'Career',
    topic: 'productivity',
  },
  {
    id: 'business-plan',
    prompt: 'Create a business plan.',
    categoryLabel: 'Business',
    topic: 'business',
  },
  {
    id: 'explain-topic',
    prompt: 'Explain a difficult topic.',
    categoryLabel: 'Education',
    topic: 'education',
  },
  {
    id: 'organize-day',
    prompt: 'Help me organize my day.',
    categoryLabel: 'Productivity',
    topic: 'productivity',
  },
  {
    id: 'creative-ideas',
    prompt: 'Generate creative ideas.',
    categoryLabel: 'Creativity',
    topic: 'general',
  },
  {
    id: 'improve-english',
    prompt: 'Help me improve my English.',
    categoryLabel: 'Writing & Language',
    topic: 'writing',
  },
  {
    id: 'explain-tools',
    prompt: 'Explain how to use LifeHub tools.',
    categoryLabel: 'LifeHub Guide',
    topic: 'general',
  },
];

export const AI_CATEGORY_TOPICS: Array<{
  id: AICategoryFocus;
  label: string;
  description: string;
  starterPrompt: string;
}> = [
  {
    id: 'general',
    label: 'General & Everyday',
    description: 'Everyday planning, creative brainstorming, practical decisions, and finding the right LifeHub tool.',
    starterPrompt: 'Explain how to use LifeHub tools.',
  },
  {
    id: 'writing',
    label: 'Writing & Language',
    description: 'Write emails, improve grammar, summarize articles, rewrite paragraphs, and polish English.',
    starterPrompt: 'Help me improve my English.',
  },
  {
    id: 'education',
    label: 'Education & Study',
    description: 'Step-by-step concept explanations, study plans, exam prep, and flashcards.',
    starterPrompt: 'Explain a difficult topic.',
  },
  {
    id: 'business',
    label: 'Business',
    description: 'Business plans, pricing clarity, invoices, customer outreach, and expense planning.',
    starterPrompt: 'Create a business plan.',
  },
  {
    id: 'productivity',
    label: 'Career & Productivity',
    description: 'CVs, cover letters, daily time blocks, project milestones, and goal checklists.',
    starterPrompt: 'Help me write a professional CV.',
  },
  {
    id: 'technology',
    label: 'Technology & Coding',
    description: 'HTML/CSS/JS/JSON debugging, clean explanations, web structure, and developer workflows.',
    starterPrompt: 'Explain semantic HTML structure and essential SEO meta tags for a landing page.',
  },
];
