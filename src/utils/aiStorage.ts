import { getCategoryById, getToolById } from '../tools/registry';
import type {
  AICategoryFocus,
  AIConversation,
  AIMessage,
  AIRecommendedAction,
} from '../types/ai';
import type { CategoryId } from '../types/tools';

const STORAGE_KEY = 'lifehub_ai_conversations_v1';

const VALID_FOCUS = new Set<AICategoryFocus>([
  'general',
  'writing',
  'education',
  'business',
  'productivity',
  'technology',
]);

export function sanitizeRecommendedActions(raw: unknown): AIRecommendedAction[] {
  if (!Array.isArray(raw)) return [];
  const out: AIRecommendedAction[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 64) : '';
    const type = obj.type === 'category' ? 'category' : 'tool';
    if (!id) continue;
    if (type === 'tool' && !getToolById(id)) continue;
    if (type === 'category' && !getCategoryById(id as CategoryId)) continue;
    const key = `${type}:${id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const resolvedName =
      type === 'tool'
        ? getToolById(id)?.name || id
        : getCategoryById(id as CategoryId)?.name || id;
    const label =
      typeof obj.label === 'string' && obj.label.trim()
        ? obj.label.trim().slice(0, 60)
        : `Open ${resolvedName}`;
    const reason =
      typeof obj.reason === 'string' && obj.reason.trim()
        ? obj.reason.trim().slice(0, 160)
        : undefined;
    const prefill =
      typeof obj.prefill === 'string' && obj.prefill.trim()
        ? obj.prefill.trim().slice(0, 4000)
        : undefined;

    out.push({ id, type, label, ...(reason ? { reason } : {}), ...(prefill ? { prefill } : {}) });
    if (out.length >= 4) break;
  }
  return out;
}

export function sanitizeAIMessage(raw: unknown): AIMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const role = obj.role === 'assistant' ? 'assistant' : obj.role === 'user' ? 'user' : null;
  if (!role) return null;
  const content = typeof obj.content === 'string' ? obj.content.slice(0, 24000) : '';
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim().slice(0, 64)
      : `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : Date.now();
  const recommendedTools = sanitizeRecommendedActions(obj.recommendedTools);
  const error = typeof obj.error === 'string' && obj.error ? obj.error.slice(0, 300) : undefined;

  return {
    id,
    role,
    content,
    createdAt,
    ...(recommendedTools.length > 0 ? { recommendedTools } : {}),
    ...(error ? { error } : {}),
  };
}

export function sanitizeAIConversation(raw: unknown): AIConversation | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)
      : `ai_${Date.now()}`;
  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim().slice(0, 120)
      : 'New Conversation';
  const categoryFocus: AICategoryFocus =
    typeof obj.categoryFocus === 'string' && VALID_FOCUS.has(obj.categoryFocus as AICategoryFocus)
      ? (obj.categoryFocus as AICategoryFocus)
      : 'general';

  let rawMessages: unknown[] = [];
  if (Array.isArray(obj.messages)) {
    rawMessages = obj.messages;
  } else if (typeof obj.messagesJson === 'string') {
    try {
      const parsed = JSON.parse(obj.messagesJson);
      if (Array.isArray(parsed)) rawMessages = parsed;
    } catch {
      rawMessages = [];
    }
  }

  const messages = rawMessages
    .map(sanitizeAIMessage)
    .filter((m): m is AIMessage => m !== null)
    .slice(-100);

  const now = Date.now();
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : now;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : now;

  return {
    id,
    title,
    categoryFocus,
    messages,
    createdAt,
    updatedAt,
  };
}

export function readLocalAIConversations(): AIConversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeAIConversation)
      .filter((c): c is AIConversation => c !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 40);
  } catch {
    return [];
  }
}

export function writeLocalAIConversations(list: AIConversation[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildFirestoreAIConversationPayload(conv: AIConversation) {
  let messages = conv.messages.slice(-100);
  let messagesJson = JSON.stringify(messages);
  while (messagesJson.length > 190000 && messages.length > 1) {
    messages = messages.slice(1);
    messagesJson = JSON.stringify(messages);
  }
  const lastMsg = messages[messages.length - 1];
  const lastMessagePreview = (lastMsg?.content || '').replace(/\s+/g, ' ').trim().slice(0, 240);

  return {
    title: (conv.title.trim() || 'New Conversation').slice(0, 120),
    categoryFocus: conv.categoryFocus,
    lastMessagePreview,
    messageCount: Math.min(200, messages.length),
    messagesJson: messagesJson.length >= 2 ? messagesJson : '[]',
  };
}

const PENDING_AI_LAUNCH_KEY = 'lifehub_pending_ai_launch';

export function setPendingAiLaunch(conversationId: string): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(PENDING_AI_LAUNCH_KEY, conversationId);
  } catch {
    // ignore
  }
}

export function consumePendingAiLaunch(): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const val = sessionStorage.getItem(PENDING_AI_LAUNCH_KEY);
    if (val) sessionStorage.removeItem(PENDING_AI_LAUNCH_KEY);
    return val;
  } catch {
    return null;
  }
}

