import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Bot,
  Check,
  Copy,
  Eraser,
  History,
  Layers,
  MessageSquarePlus,
  Pencil,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useNotifications } from '../../context/NotificationContext';
import { LifeHubWordmark } from '../LifeHubLogo';
import {
  AI_CATEGORY_TOPICS,
  AI_WELCOME_SUGGESTIONS,
  type AICategoryFocus,
  type AIConversation,
  type AIMessage,
  type AIRecommendedAction,
} from '../../types/ai';
import type { CategoryId } from '../../types/tools';
import type { WritingToolId } from '../../types/writing';
import { getCategoryById, getToolById } from '../../tools/registry';
import { getLocalizedCategory, getLocalizedTool } from '../../i18n/catalogTranslations';
import { getLanguageOption } from '../../i18n/types';
import { consumePendingAiLaunch } from '../../utils/aiStorage';
import { setPendingWritingLaunch } from '../../utils/writingStorage';
import { safeParseApiJson } from '../../utils/safeApiJson';

interface AIStatusResponse {
  configured: boolean;
  model: string;
  toolCount: number;
  categoryCount: number;
}

interface LifeHubAIPageProps {
  initialPrompt?: string;
  initialTopic?: AICategoryFocus;
  onConsumeInitialPrompt?: () => void;
  onBackHome: () => void;
  onOpenTool: (toolId: string) => void;
  onSelectCategory: (categoryId: CategoryId) => void;
}

const AUTO_LOAD_WRITING_TOOLS = new Set<string>([
  'text-formatter',
  'word-counter',
  'grammar-checker',
  'paragraph-summarizer',
  'sentence-rewriter',
  'text-translator',
  'professional-email-generator',
  'cover-letter-maker',
  'letter-generator',
  'story-writer',
]);

function createEmptyConversation(topic: AICategoryFocus = 'general'): AIConversation {
  const now = Date.now();
  return {
    id: `conv_${now}_${Math.random().toString(36).slice(2, 6)}`,
    title: 'New Conversation',
    categoryFocus: topic,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function deriveTitleFromPrompt(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Conversation';
  return cleaned.length > 52 ? `${cleaned.slice(0, 49)}...` : cleaned;
}

// Safe inline markdown span renderer (inline code, bold, italic) using React elements only
function renderInlineSegments(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-200/80 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[0.85em] text-blue-700 dark:text-blue-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 3) {
      return (
        <em key={idx} className="italic text-slate-800 dark:text-slate-100">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const CodeBlockBox: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3 py-1.5 text-[11px] text-slate-400">
        <span className="font-mono uppercase">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? 'Copied' : 'Copy Code'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs font-mono leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function parseTableBlock(lines: string[], startIndex: number): {
  headers: string[];
  rows: string[][];
  nextIndex: number;
} | null {
  if (startIndex + 1 >= lines.length) return null;
  const headerLine = lines[startIndex].trim();
  const sepLine = lines[startIndex + 1].trim();
  if (!headerLine.startsWith('|') || !sepLine.startsWith('|')) return null;
  if (!/^\|?[\s:|-]+\|[\s:|-]*$/.test(sepLine)) return null;

  const splitCells = (raw: string) =>
    raw
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());

  const headers = splitCells(headerLine);
  if (headers.length === 0) return null;

  const rows: string[][] = [];
  let idx = startIndex + 2;
  while (idx < lines.length && lines[idx].trim().startsWith('|')) {
    rows.push(splitCells(lines[idx].trim()));
    idx += 1;
  }
  return { headers, rows, nextIndex: idx };
}

// Safe structured markdown renderer using pure React elements (no HTML injection)
const SafeMarkdownContent: React.FC<{ content: string }> = ({ content }) => {
  const blocks = useMemo(() => {
    const out: Array<
      | { kind: 'code'; lang: string; code: string }
      | { kind: 'text'; text: string }
    > = [];
    const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    while ((match = fenceRegex.exec(content)) !== null) {
      if (match.index > lastIdx) {
        out.push({ kind: 'text', text: content.slice(lastIdx, match.index) });
      }
      out.push({ kind: 'code', lang: match[1] || '', code: match[2].replace(/\n$/, '') });
      lastIdx = fenceRegex.lastIndex;
    }
    if (lastIdx < content.length) {
      const tail = content.slice(lastIdx);
      const openFence = tail.match(/```([a-zA-Z0-9_-]*)\n([\s\S]*)$/);
      if (openFence && openFence.index !== undefined) {
        if (openFence.index > 0) {
          out.push({ kind: 'text', text: tail.slice(0, openFence.index) });
        }
        out.push({ kind: 'code', lang: openFence[1] || '', code: openFence[2] });
      } else {
        out.push({ kind: 'text', text: tail });
      }
    }
    return out;
  }, [content]);

  return (
    <div className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200 break-words">
      {blocks.map((block, bIdx) => {
        if (block.kind === 'code') {
          return <CodeBlockBox key={bIdx} language={block.lang} code={block.code} />;
        }
        const lines = block.text.split('\n');
        const renderedLines: React.ReactNode[] = [];
        for (let i = 0; i < lines.length; i += 1) {
          const table = parseTableBlock(lines, i);
          if (table) {
            renderedLines.push(
              <div
                key={`tbl-${i}`}
                className="my-2 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700/80"
              >
                <table className="w-full text-start text-xs border-collapse">
                  <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-white">
                    <tr>
                      {table.headers.map((h, hIdx) => (
                        <th key={hIdx} className="px-3 py-2 font-semibold border-b border-slate-200 dark:border-slate-700">
                          {renderInlineSegments(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {table.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="bg-white/60 dark:bg-slate-900/40">
                        {table.headers.map((_, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 align-top">
                            {renderInlineSegments(row[cIdx] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            i = table.nextIndex - 1;
            continue;
          }

          const line = lines[i].trimEnd();
          const trimmed = line.trim();
          if (!trimmed) {
            renderedLines.push(<div key={i} className="h-1" />);
            continue;
          }
          if (/^---+$/.test(trimmed)) {
            renderedLines.push(
              <hr key={i} className="my-2 border-slate-200 dark:border-slate-700/70" />
            );
            continue;
          }
          if (line.startsWith('### ')) {
            renderedLines.push(
              <h4 key={i} className="font-display text-sm font-bold text-slate-900 dark:text-white pt-1">
                {renderInlineSegments(line.slice(4))}
              </h4>
            );
            continue;
          }
          if (line.startsWith('## ')) {
            renderedLines.push(
              <h3 key={i} className="font-display text-base font-bold text-slate-900 dark:text-white pt-1.5">
                {renderInlineSegments(line.slice(3))}
              </h3>
            );
            continue;
          }
          if (line.startsWith('# ')) {
            renderedLines.push(
              <h3 key={i} className="font-display text-base font-bold text-slate-900 dark:text-white pt-1.5">
                {renderInlineSegments(line.slice(2))}
              </h3>
            );
            continue;
          }
          if (trimmed.startsWith('> ')) {
            renderedLines.push(
              <blockquote
                key={i}
                className="border-s-2 border-[#2878FF] ps-3 py-0.5 text-slate-600 dark:text-[#AFC4E8] italic"
              >
                {renderInlineSegments(trimmed.slice(2))}
              </blockquote>
            );
            continue;
          }
          if (/^[-*•]\s+/.test(trimmed)) {
            renderedLines.push(
              <div key={i} className="flex items-start gap-2 ps-1">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#2878FF] shrink-0" />
                <span className="flex-1">{renderInlineSegments(trimmed.replace(/^[-*•]\s+/, ''))}</span>
              </div>
            );
            continue;
          }
          if (/^\d+\.\s+/.test(trimmed)) {
            const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
            if (numMatch) {
              renderedLines.push(
                <div key={i} className="flex items-start gap-2 ps-1">
                  <span className="font-mono text-xs font-bold text-blue-600 dark:text-[#66A3FF] mt-0.5 shrink-0 tabular-nums">
                    {numMatch[1]}
                  </span>
                  <span className="flex-1">{renderInlineSegments(numMatch[2])}</span>
                </div>
              );
              continue;
            }
          }
          renderedLines.push(<p key={i}>{renderInlineSegments(line)}</p>);
        }
        return (
          <div key={bIdx} className="space-y-1.5">
            {renderedLines}
          </div>
        );
      })}
    </div>
  );
};

export const LifeHubAIPage: React.FC<LifeHubAIPageProps> = ({
  initialPrompt,
  initialTopic,
  onConsumeInitialPrompt,
  onBackHome,
  onOpenTool,
  onSelectCategory,
}) => {
  const {
    user,
    aiConversations,
    saveAiConversation,
    renameAiConversation,
    deleteAiConversation,
    clearAllAiConversations,
    setAiHandoff,
    saveAiCreation,
    t,
    language,
  } = useWorkspace();
  const { notify } = useNotifications();

  const localizedTopicLabel = (topicId: AICategoryFocus): string => {
    switch (topicId) {
      case 'writing':
        return t.aiTopicWriting;
      case 'business':
        return t.aiTopicBusiness;
      case 'education':
        return t.aiTopicStudy;
      case 'productivity':
        return t.aiTopicCareer;
      case 'technology':
        return t.aiTopicCreative;
      default:
        return t.aiTopicGeneral;
    }
  };

  const localizedSuggestionText = (id: string, fallback: string): string => {
    switch (id) {
      case 'cv-help':
        return t.aiSuggestion1;
      case 'business-plan':
        return t.aiSuggestion2;
      case 'explain-topic':
        return t.aiSuggestion3;
      case 'organize-day':
        return t.aiSuggestion4;
      case 'creative-ideas':
        return t.aiSuggestion5;
      case 'improve-english':
        return t.aiSuggestion6;
      case 'explain-tools':
        return t.aiSuggestion7;
      default:
        return fallback;
    }
  };

  const localizedSuggestionCategory = (topic: AICategoryFocus, id: string): string => {
    if (id === 'explain-tools') return t.navHelp;
    if (id === 'creative-ideas') return t.aiTopicCreative;
    return localizedTopicLabel(topic);
  };

  const [aiStatus, setAiStatus] = useState<AIStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [activeConvId, setActiveConvId] = useState<string>(() =>
    aiConversations.length > 0 ? aiConversations[0].id : ''
  );
  const [draftConv, setDraftConv] = useState<AIConversation>(() =>
    createEmptyConversation(initialTopic || 'general')
  );

  const [inputText, setInputText] = useState('');
  const [topicFocus, setTopicFocus] = useState<AICategoryFocus>(initialTopic || 'general');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [savedWorkspaceMsgIds, setSavedWorkspaceMsgIds] = useState<Record<string, boolean>>({});

  const [historySearch, setHistorySearch] = useState('');
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [showJumpBottom, setShowJumpBottom] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);

  // Fetch real server configuration status without revealing secrets
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/ai/status');
        const parsed = await safeParseApiJson<AIStatusResponse>(res);
        if (active && parsed.ok && res.ok) {
          setAiStatus(parsed.data);
        }
      } catch {
        // leave null on network error
      } finally {
        if (active) setStatusLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Consume initial starter prompt passed from Home shortcut cleanly
  useEffect(() => {
    if (initialPrompt || initialTopic) {
      const nextTopic = initialTopic || 'general';
      setTopicFocus(nextTopic);
      const fresh = createEmptyConversation(nextTopic);
      setDraftConv(fresh);
      setActiveConvId(fresh.id);
      if (initialPrompt) {
        setInputText(initialPrompt);
      }
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt, initialTopic, onConsumeInitialPrompt]);

  useEffect(() => {
    if (aiConversations.length === 0) return;
    const pendingConvId = consumePendingAiLaunch();
    if (pendingConvId && aiConversations.some((c) => c.id === pendingConvId)) {
      setActiveConvId(pendingConvId);
    }
  }, [aiConversations]);

  const activeConversation = useMemo<AIConversation>(() => {
    const saved = aiConversations.find((c) => c.id === activeConvId);
    if (saved) return saved;
    if (draftConv.id === activeConvId || aiConversations.length === 0) return draftConv;
    return aiConversations[0];
  }, [activeConvId, aiConversations, draftConv]);

  useEffect(() => {
    setTopicFocus(activeConversation.categoryFocus);
  }, [activeConversation.id, activeConversation.categoryFocus]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
    setShowJumpBottom(false);
    isNearBottomRef.current = true;
  }, []);

  useEffect(() => {
    if (isNearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({
        behavior: streamingContent ? 'auto' : 'smooth',
        block: 'end',
      });
    }
  }, [activeConversation.messages.length, streamingContent]);

  const handleThreadScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distance < 96;
    isNearBottomRef.current = nearBottom;
    setShowJumpBottom(!nearBottom && activeConversation.messages.length > 0);
  };

  const filteredConversations = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return aiConversations;
    return aiConversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [aiConversations, historySearch]);

  const handleStartNewChat = useCallback(
    (topic: AICategoryFocus = topicFocus) => {
      if (isStreaming) {
        abortControllerRef.current?.abort();
      }
      const next = createEmptyConversation(topic);
      setDraftConv(next);
      setActiveConvId(next.id);
      setChatError(null);
      setStreamingContent('');
      setConfirmClearAll(false);
      setMobileHistoryOpen(false);
    },
    [isStreaming, topicFocus]
  );

  const handleStopGenerating = () => {
    abortControllerRef.current?.abort();
  };

  const handleClearMessages = async () => {
    if (isStreaming) abortControllerRef.current?.abort();
    const cleared: AIConversation = {
      ...activeConversation,
      messages: [],
      updatedAt: Date.now(),
    };
    setDraftConv(cleared);
    if (aiConversations.some((c) => c.id === activeConversation.id)) {
      await saveAiConversation(cleared);
    }
    setChatError(null);
    setStreamingContent('');
  };

  const handleConfirmClearAllHistory = async () => {
    if (isStreaming) abortControllerRef.current?.abort();
    await clearAllAiConversations();
    const fresh = createEmptyConversation(topicFocus);
    setDraftConv(fresh);
    setActiveConvId(fresh.id);
    setChatError(null);
    setStreamingContent('');
    setConfirmClearAll(false);
    setMobileHistoryOpen(false);
  };

  const runAssistantRequest = async (
    convSnapshot: AIConversation,
    userPromptText?: string,
    overrideFocus?: AICategoryFocus
  ) => {
    const effectiveFocus = overrideFocus ?? topicFocus;
    const baseMessages = [...convSnapshot.messages];
    let nextConv = convSnapshot;

    if (userPromptText !== undefined) {
      const userMsg: AIMessage = {
        id: `msg_${Date.now()}_u`,
        role: 'user',
        content: userPromptText,
        createdAt: Date.now(),
      };
      nextConv = {
        ...convSnapshot,
        title:
          convSnapshot.messages.length === 0
            ? deriveTitleFromPrompt(userPromptText)
            : convSnapshot.title,
        categoryFocus: effectiveFocus,
        messages: [...baseMessages, userMsg],
        updatedAt: Date.now(),
      };
      setDraftConv(nextConv);
      setActiveConvId(nextConv.id);
      isNearBottomRef.current = true;
      await saveAiConversation(nextConv);
    }

    setChatError(null);
    setIsStreaming(true);
    setStreamingContent('');

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let accumulated = '';
    let finalActions: AIRecommendedAction[] = [];

    const requestPayload = {
      categoryFocus: effectiveFocus,
      language,
      languageName: getLanguageOption(language).englishName,
      messages: nextConv.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    };

    const runChatAttempt = async (useStream: boolean): Promise<{ shouldFallbackToJson: boolean; handledStop?: boolean }> => {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          ...requestPayload,
          stream: useStream,
        }),
      });

      const contentType = (response.headers.get('content-type') || '').toLowerCase();

      if (!contentType.includes('text/event-stream')) {
        const parsed = await safeParseApiJson<{
          available?: boolean;
          reason?: string;
          error?: string;
          content?: string;
          recommendedTools?: AIRecommendedAction[];
        }>(response, `LifeHub AI returned an unexpected response (HTTP ${response.status}). Please try again.`);

        if (!parsed.ok) {
          if (useStream && parsed.isHtml && response.status !== 404) {
            return { shouldFallbackToJson: true };
          }
          throw new Error(parsed.errorMessage);
        }

        const payload = parsed.data;
        if (payload.available === false) {
          const notice =
            payload.reason ||
            payload.error ||
            'No GEMINI_API_KEY is configured in Settings > Secrets.';
          setChatError(notice);
          setAiStatus((prev) => (prev ? { ...prev, configured: false } : prev));
          return { shouldFallbackToJson: false, handledStop: true };
        }
        if (!response.ok || payload.error) {
          throw new Error(payload.error || `LifeHub AI request failed (HTTP ${response.status}).`);
        }
        accumulated = payload.content || '';
        finalActions = payload.recommendedTools || [];
        return { shouldFallbackToJson: false };
      }

      const reader = response.body?.getReader();
      if (!reader) {
        if (useStream) return { shouldFallbackToJson: true };
        throw new Error('Streaming response is unavailable right now. Please try again.');
      }
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = 'message';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trimEnd();
          if (!line) {
            currentEvent = 'message';
            continue;
          }
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;
            try {
              const parsed = JSON.parse(jsonText) as {
                text?: string;
                content?: string;
                recommendedTools?: AIRecommendedAction[];
                error?: string;
              };
              if (currentEvent === 'chunk' && typeof parsed.text === 'string') {
                accumulated += parsed.text;
                setStreamingContent(accumulated);
              } else if (currentEvent === 'done') {
                if (typeof parsed.content === 'string') {
                  accumulated = parsed.content;
                }
                if (Array.isArray(parsed.recommendedTools)) {
                  finalActions = parsed.recommendedTools;
                }
              } else if (currentEvent === 'error') {
                throw new Error(parsed.error || 'LifeHub AI streaming error.');
              }
            } catch (innerErr) {
              if (currentEvent === 'error') throw innerErr;
            }
          }
        }
      }

      if (!accumulated.trim() && useStream) {
        return { shouldFallbackToJson: true };
      }
      return { shouldFallbackToJson: false };
    };

    try {
      let attempt = await runChatAttempt(true);
      if (attempt.shouldFallbackToJson && !controller.signal.aborted) {
        accumulated = '';
        finalActions = [];
        setStreamingContent('');
        attempt = await runChatAttempt(false);
      }

      if (attempt.handledStop) {
        return;
      }

      if (!accumulated.trim()) {
        throw new Error(
          'LifeHub AI did not receive any response text. Please try sending your message again.'
        );
      }

      const assistantMsg: AIMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant',
        content: accumulated.trim(),
        createdAt: Date.now(),
        recommendedTools: finalActions,
      };
      const finishedConv: AIConversation = {
        ...nextConv,
        messages: [...nextConv.messages, assistantMsg],
        updatedAt: Date.now(),
      };
      setDraftConv(finishedConv);
      await saveAiConversation(finishedConv);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (accumulated.trim()) {
          const partialMsg: AIMessage = {
            id: `msg_${Date.now()}_a`,
            role: 'assistant',
            content: `${accumulated.trim()}\n\n_(Generation stopped)_`,
            createdAt: Date.now(),
          };
          const finishedConv: AIConversation = {
            ...nextConv,
            messages: [...nextConv.messages, partialMsg],
            updatedAt: Date.now(),
          };
          setDraftConv(finishedConv);
          await saveAiConversation(finishedConv);
        }
      } else {
        const rawMessage = err instanceof Error ? err.message : '';
        const friendlyMessage =
          !rawMessage ||
          rawMessage.includes('Failed to fetch') ||
          rawMessage.includes('NetworkError')
            ? 'Unable to reach LifeHub AI right now. Please check your connection and try again.'
            : rawMessage.includes('not valid JSON') || rawMessage.includes('<!doctype')
            ? 'LifeHub AI could not reach the backend AI service right now. Please refresh the page or try again in a moment.'
            : rawMessage;
        setChatError(friendlyMessage);
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
      setStreamingContent('');
    }
  };

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || isStreaming) return;
    setInputText('');
    await runAssistantRequest(activeConversation, trimmed);
  };

  const handleWelcomeSuggestionClick = async (prompt: string, topic: AICategoryFocus) => {
    if (isStreaming) return;
    setTopicFocus(topic);
    const base =
      activeConversation.messages.length === 0
        ? { ...activeConversation, categoryFocus: topic }
        : createEmptyConversation(topic);
    await runAssistantRequest(base, prompt, topic);
  };

  const handleRegenerate = async () => {
    if (isStreaming || activeConversation.messages.length === 0) return;
    const msgs = [...activeConversation.messages];
    if (msgs[msgs.length - 1]?.role === 'assistant') {
      msgs.pop();
    }
    if (msgs.length === 0) return;
    const trimmedConv: AIConversation = {
      ...activeConversation,
      messages: msgs,
      updatedAt: Date.now(),
    };
    setDraftConv(trimmedConv);
    await saveAiConversation(trimmedConv);
    await runAssistantRequest(trimmedConv);
  };

  const handleRetryLast = async () => {
    if (isStreaming || activeConversation.messages.length === 0) return;
    await runAssistantRequest(activeConversation);
  };

  const handleCopyMessage = async (msg: AIMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      window.setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveMessageToWorkspace = async (msg: AIMessage, index: number) => {
    const prevMsg = index > 0 ? activeConversation.messages[index - 1] : undefined;
    const promptText = prevMsg?.role === 'user' ? prevMsg.content : activeConversation.title;
    const title = deriveTitleFromPrompt(promptText || msg.content.slice(0, 60));
    const saved = await saveAiCreation({
      title,
      prompt: promptText,
      content: msg.content,
      categoryFocus: activeConversation.categoryFocus,
      sourceConvId: activeConversation.id,
      favorite: false,
    });
    if (saved) {
      setSavedWorkspaceMsgIds((prev) => ({ ...prev, [msg.id]: true }));
    }
  };

  const handleRecommendedActionClick = (action: AIRecommendedAction, sourceContent: string) => {
    if (action.type === 'category') {
      const cat = getCategoryById(action.id as CategoryId);
      if (cat) {
        onSelectCategory(cat.id);
      }
      return;
    }
    const tool = getToolById(action.id);
    if (!tool) return;
    const transferText = (action.prefill || sourceContent).slice(0, 4000);
    setAiHandoff({
      toolId: tool.id,
      promptText: transferText,
      sourceLabel: 'LifeHub AI',
      createdAt: Date.now(),
    });
    if (AUTO_LOAD_WRITING_TOOLS.has(tool.id)) {
      setPendingWritingLaunch({
        toolId: tool.id as WritingToolId,
        content: transferText,
        title: `AI Draft — ${tool.name}`,
      });
    }
    notify({
      title: `Opened ${tool.name}`,
      message: AUTO_LOAD_WRITING_TOOLS.has(tool.id)
        ? 'Your AI draft was loaded directly into the editor.'
        : 'Context from LifeHub AI is ready at the top of your tool workspace.',
      category: 'ai-updates',
      type: 'info',
      silentToast: true,
    });
    onOpenTool(tool.id);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-50/90 dark:bg-[#081426] border-e border-slate-200 dark:border-[#2878FF]/20">
      <div className="p-3.5 border-b border-slate-200 dark:border-[#2878FF]/20 space-y-2.5">
        <div className="flex items-center justify-between gap-2 lg:hidden">
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            {t.aiHistoryHeading}
          </span>
          <button
            type="button"
            onClick={() => setMobileHistoryOpen(false)}
            aria-label={t.commonClose}
            className="rounded-lg p-1 text-slate-500 hover:text-slate-900 dark:text-[#AFC4E8] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleStartNewChat(topicFocus)}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-3.5 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_-6px_rgba(40,120,255,0.55)] transition whitespace-nowrap"
        >
          <MessageSquarePlus className="h-4 w-4 shrink-0" />
          <span>{t.aiNewChatBtn}</span>
        </button>

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-400 dark:text-[#AFC4E8] absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
            placeholder={t.commonSearch}
            aria-label={t.commonSearch}
            className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] ps-8 pe-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#AFC4E8]/70 focus:outline-none focus:border-[#2878FF]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {filteredConversations.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-slate-500 dark:text-[#AFC4E8]/80">
            {t.aiNoHistory}
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const active = conv.id === activeConversation.id;
            const isRenaming = renamingId === conv.id;
            return (
              <div
                key={conv.id}
                className={`group rounded-xl border p-2.5 transition ${
                  active
                    ? 'border-[#2878FF]/60 bg-blue-50/75 dark:bg-[#172C49]'
                    : 'border-transparent hover:bg-slate-100 dark:hover:bg-[#102442]'
                }`}
              >
                {isRenaming ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await renameAiConversation(conv.id, renameValue);
                      setRenamingId(null);
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      autoFocus
                      aria-label="Rename conversation"
                      className="flex-1 min-w-0 rounded-lg border border-[#2878FF] bg-white dark:bg-[#081426] px-2 py-1 text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      aria-label="Save conversation name"
                      className="rounded-lg bg-[#2878FF] p-1 text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConvId(conv.id);
                        setChatError(null);
                        setMobileHistoryOpen(false);
                      }}
                      className="min-w-0 flex-1 text-start"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {conv.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#AFC4E8]/80 tabular-nums">
                        <span>{localizedTopicLabel(conv.categoryFocus)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{conv.messages.length}</span>
                      </div>
                    </button>
                    <div className="flex items-center gap-0.5 opacity-85 group-hover:opacity-100 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(conv.id);
                          setRenameValue(conv.title);
                        }}
                        aria-label={`${t.commonRename} ${conv.title}`}
                        className="rounded-md p-1 text-slate-400 hover:text-[#2878FF] dark:hover:text-[#66A3FF]"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAiConversation(conv.id);
                          if (activeConvId === conv.id) {
                            handleStartNewChat(topicFocus);
                          }
                        }}
                        aria-label={`${t.commonDelete} ${conv.title}`}
                        className="rounded-md p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-slate-200 dark:border-[#2878FF]/20 px-3.5 py-2.5 space-y-2 text-[11px] text-slate-500 dark:text-[#AFC4E8]/85">
        {aiConversations.length > 0 && (
          <div>
            {confirmClearAll ? (
              <div className="rounded-xl border border-rose-300/70 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 p-2 space-y-1.5">
                <div className="font-semibold text-rose-800 dark:text-rose-200">
                  {t.wsConfirmDeleteDesc}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleConfirmClearAllHistory()}
                    className="rounded-lg bg-rose-600 hover:bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    {t.commonDelete}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {t.commonCancel}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8] hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400 transition"
              >
                <Trash2 className="h-3 w-3" />
                <span>{t.aiClearChatBtn}</span>
              </button>
            )}
          </div>
        )}
        <div>
          {user && user.emailVerified ? t.wsSyncStatusSynced : t.wsSyncStatusLocal}
        </div>
      </div>
    </div>
  );

  const lastMessage = activeConversation.messages[activeConversation.messages.length - 1];

  return (
    <div className="space-y-4">
      {/* Top Breadcrumb & Service Status Metadata (Zero-pill discipline) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-[#AFC4E8] hover:text-[#2878FF] dark:hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{t.backHome}</span>
        </button>

        {!statusLoading && aiStatus && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#AFC4E8] tabular-nums">
            <span
              className={
                aiStatus.configured
                  ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                  : 'font-semibold text-amber-700 dark:text-amber-300'
              }
            >
              {aiStatus.configured ? t.aiTitle : t.aiUnconfiguredNote}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px]">{aiStatus.model}</span>
            <span aria-hidden="true">·</span>
            <span>{aiStatus.toolCount} {t.toolsCountSuffix}</span>
          </div>
        )}
      </div>

      {/* Main Split AI Workspace */}
      <div className="relative grid lg:grid-cols-[276px_1fr] min-h-[600px] lg:h-[calc(100vh-11rem)] max-h-[860px] rounded-3xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442]/92 shadow-xl overflow-hidden">
        {/* Desktop History Sidebar */}
        <aside className="hidden lg:block h-full overflow-hidden">{sidebarContent}</aside>

        {/* Mobile History Drawer */}
        {mobileHistoryOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div className="w-72 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</div>
            <button
              type="button"
              aria-label="Close chat history"
              onClick={() => setMobileHistoryOpen(false)}
              className="flex-1 bg-slate-950/60"
            />
          </div>
        )}

        {/* Chat Panel */}
        <div className="flex flex-col h-full min-w-0 overflow-hidden">
          {/* Chat Header */}
          <div className="border-b border-slate-200 dark:border-[#2878FF]/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-slate-50/75 dark:bg-[#081426]/90">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(true)}
                className="lg:hidden inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-white whitespace-nowrap shrink-0 tabular-nums"
              >
                <History className="h-3.5 w-3.5" />
                <span>
                  {t.aiHistoryHeading} ({aiConversations.length})
                </span>
              </button>
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-white flex items-center justify-center shrink-0 shadow-[0_6px_18px_-6px_rgba(40,120,255,0.6)]">
                <Bot className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                  <LifeHubWordmark variant="compact" className="!text-base" />
                  <span className="text-[#2878FF] dark:text-[#66A3FF]">{t.aiTitle}</span>
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                  {activeConversation.messages.length === 0 ? t.aiSubtitle : activeConversation.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {activeConversation.messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearMessages}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-[#AFC4E8] hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400 whitespace-nowrap"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.aiClearChatBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleStartNewChat(topicFocus)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] whitespace-nowrap"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 text-[#2878FF]" />
                <span className="hidden sm:inline">{t.aiNewChatBtn}</span>
              </button>
            </div>
          </div>

          {/* Capability Focus Selector */}
          <div className="border-b border-slate-200 dark:border-[#2878FF]/20 px-4 py-2 flex items-center gap-1.5 overflow-x-auto bg-white dark:bg-[#081426]/80">
            {AI_CATEGORY_TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => setTopicFocus(topic.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition shrink-0 ${
                  topicFocus === topic.id
                    ? 'bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white'
                    : 'text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-100 dark:hover:bg-[#172C49]'
                }`}
              >
                {localizedTopicLabel(topic.id)}
              </button>
            ))}
          </div>

          {/* Honest Unconfigured Notice when server has no GEMINI_API_KEY */}
          {!statusLoading && aiStatus && !aiStatus.configured && (
            <div className="mx-4 mt-3 rounded-2xl border border-amber-300/70 dark:border-amber-600/50 bg-amber-50/85 dark:bg-amber-950/35 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold">{t.aiUnconfiguredNote}</div>
              </div>
            </div>
          )}

          {/* Scrollable Message Thread */}
          <div
            ref={scrollContainerRef}
            onScroll={handleThreadScroll}
            className="relative flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
          >
            {activeConversation.messages.length === 0 && !streamingContent ? (
              <div className="max-w-3xl mx-auto py-3 space-y-5">
                <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-gradient-to-br from-blue-50/70 via-white to-violet-50/60 dark:from-[#081426] dark:via-[#102442] dark:to-[#18174A] p-5 sm:p-6 space-y-3">
                  <div className="flex items-start gap-3.5">
                    <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_-6px_rgba(40,120,255,0.55)]">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white leading-snug">
                        {t.aiWelcomeMessage}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                        {t.aiSubtitle}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
                    {t.startChattingLabel}
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {AI_WELCOME_SUGGESTIONS.map((item) => {
                      const promptText = localizedSuggestionText(item.id, item.prompt);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={isStreaming}
                          onClick={() => void handleWelcomeSuggestionClick(promptText, item.topic)}
                          className="group text-start rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/90 p-3.5 hover:border-[#2878FF] dark:hover:border-[#66A3FF] transition flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                              {localizedSuggestionCategory(item.topic, item.id)}
                            </div>
                            <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-white leading-snug">
                              {promptText}
                            </div>
                          </div>
                          <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-[#2878FF] dark:text-[#AFC4E8] dark:group-hover:text-white shrink-0 mt-1 transition rtl:-scale-x-100" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {activeConversation.messages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  const isLastAssistant =
                    !isUser && idx === activeConversation.messages.length - 1;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[92%] sm:max-w-[84%] rounded-2xl px-4 py-3 space-y-2.5 ${
                          isUser
                            ? 'bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white shadow-sm'
                            : 'border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50/90 dark:bg-[#172C49]/95 text-slate-900 dark:text-white'
                        }`}
                      >
                        {isUser ? (
                          <div className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                            {msg.content}
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-700/70 pb-1.5">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2878FF] dark:text-[#66A3FF]">
                                <Bot className="h-3.5 w-3.5" />
                                <span>LifeHub AI</span>
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopyMessage(msg)}
                                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-200/60 dark:hover:bg-[#102442]"
                                >
                                  {copiedMsgId === msg.id ? (
                                    <Check className="h-3 w-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span>{copiedMsgId === msg.id ? t.aiCopiedBtn : t.aiCopyBtn}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleSaveMessageToWorkspace(msg, idx)}
                                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-200/60 dark:hover:bg-[#102442]"
                                >
                                  {savedWorkspaceMsgIds[msg.id] ? (
                                    <Check className="h-3 w-3 text-emerald-500" />
                                  ) : (
                                    <Bookmark className="h-3 w-3 text-[#2878FF]" />
                                  )}
                                  <span>
                                    {savedWorkspaceMsgIds[msg.id] ? t.aiSavedToWorkspaceMsg : t.aiSaveToWorkspaceBtn}
                                  </span>
                                </button>
                                {isLastAssistant && !isStreaming && (
                                  <button
                                    type="button"
                                    onClick={handleRegenerate}
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-200/60 dark:hover:bg-[#102442]"
                                  >
                                    <RefreshCw className="h-3 w-3" />
                                    <span>{t.aiRegenerateBtn}</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            <SafeMarkdownContent content={msg.content} />

                            {msg.recommendedTools && msg.recommendedTools.length > 0 && (
                              <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700/70 space-y-2">
                                <div className="text-[11px] font-bold text-slate-500 dark:text-[#AFC4E8]">
                                  {t.featuredToolsHeading}
                                </div>
                                <div className="grid gap-2 sm:grid-cols-2">
                                  {msg.recommendedTools.map((act) => {
                                    const resolvedTool =
                                      act.type === 'tool' ? getToolById(act.id) : undefined;
                                    const resolvedCat =
                                      act.type === 'category'
                                        ? getCategoryById(act.id as CategoryId)
                                        : undefined;
                                    if (!resolvedTool && !resolvedCat) return null;
                                    const localizedTool = resolvedTool
                                      ? getLocalizedTool(resolvedTool, language)
                                      : undefined;
                                    const localizedCat = resolvedCat
                                      ? getLocalizedCategory(resolvedCat, language)
                                      : undefined;
                                    const description =
                                      act.reason ||
                                      localizedTool?.shortDescription ||
                                      localizedCat?.description ||
                                      '';
                                    const supportsAutoTransfer = Boolean(
                                      resolvedTool && AUTO_LOAD_WRITING_TOOLS.has(resolvedTool.id)
                                    );
                                    return (
                                      <div
                                        key={`${act.type}:${act.id}`}
                                        className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426]/80 p-3 flex flex-col justify-between gap-2"
                                      >
                                        <div className="space-y-0.5">
                                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                                            <Layers className="h-3.5 w-3.5 text-[#2878FF] shrink-0" />
                                            <span className="truncate">
                                              {localizedTool?.name || localizedCat?.name}
                                            </span>
                                          </div>
                                          {description && (
                                            <p className="text-[11px] text-slate-600 dark:text-[#AFC4E8] line-clamp-2 leading-relaxed">
                                              {description}
                                            </p>
                                          )}
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => handleRecommendedActionClick(act, msg.content)}
                                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-2.5 py-1.5 text-[11px] font-semibold text-white transition whitespace-nowrap"
                                        >
                                          <span>
                                            {supportsAutoTransfer
                                              ? `${t.openToolLabel} · ${localizedTool?.name}`
                                              : localizedTool?.name || localizedCat?.name || act.label}
                                          </span>
                                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" />
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isStreaming && (
                  <div className="flex justify-start">
                    <div className="max-w-[92%] sm:max-w-[84%] rounded-2xl border border-blue-200 dark:border-[#2878FF]/40 bg-slate-50/90 dark:bg-[#172C49]/95 px-4 py-3 space-y-2">
                      <div className="flex items-center gap-2 text-[11px] font-bold text-[#2878FF] dark:text-[#66A3FF]">
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        <span>{t.aiThinkingLabel}</span>
                      </div>
                      {streamingContent ? (
                        <SafeMarkdownContent content={streamingContent} />
                      ) : (
                        <div className="space-y-1.5 py-1">
                          <div className="h-3.5 w-48 rounded bg-slate-200 dark:bg-slate-700/70 animate-pulse" />
                          <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-700/70 animate-pulse" />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {chatError && (
              <div className="rounded-2xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{chatError}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {lastMessage?.role === 'user' && (
                    <button
                      type="button"
                      onClick={handleRetryLast}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>{t.commonRefresh}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setChatError(null)}
                    aria-label={t.commonClose}
                    className="rounded-md p-1 hover:bg-rose-100 dark:hover:bg-rose-900/50"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {showJumpBottom && (
            <div className="flex justify-center pb-2">
              <button
                type="button"
                onClick={() => scrollToBottom('smooth')}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2878FF]/35 bg-white dark:bg-[#172C49] px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-white shadow-sm hover:border-[#2878FF]"
              >
                <ArrowDown className="h-3 w-3" />
                <span>{t.commonContinue}</span>
              </button>
            </div>
          )}

          {/* Prompt Composer & Transparency Notice */}
          <div className="border-t border-slate-200 dark:border-[#2878FF]/20 p-3 sm:p-4 bg-white dark:bg-[#081426]/95 space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="flex items-end gap-2 rounded-2xl border border-slate-300 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#172C49]/90 p-2 focus-within:ring-2 focus-within:ring-[#2878FF]"
            >
              <textarea
                rows={2}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={t.aiPromptPlaceholder}
                aria-label={t.aiPromptPlaceholder}
                className="flex-1 resize-none bg-transparent px-2.5 py-1.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#AFC4E8]/70 focus:outline-none max-h-36"
              />
              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopGenerating}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 text-xs font-semibold text-white shrink-0 transition whitespace-nowrap"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>{t.aiStopBtn}</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-4 text-xs font-semibold text-white disabled:opacity-45 shrink-0 transition whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5 rtl:-scale-x-100" />
                  <span>{t.aiSendBtn}</span>
                </button>
              )}
            </form>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#AFC4E8]/80 px-1">
              <ShieldAlert className="h-3.5 w-3.5 text-[#2878FF] shrink-0" />
              <span>{t.aiPrivacyNote}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
