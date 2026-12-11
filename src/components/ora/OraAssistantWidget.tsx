import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Armchair,
  Check,
  Copy,
  Database,
  Globe,
  History,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { assistantApi } from '../../services/assistantApi';
import type {
  OraAssistantStatus,
  OraBookCard,
  OraConversationSummary,
  OraLanguage,
  OraMessage,
  OraSeatCard,
} from '../../types/ora';
import { INDIA_TIMEZONE } from '../../utils/libraryRules';
import { getDefaultPromptsForRole } from '../../utils/oraEngine';
import { OraActionConfirmCard } from './OraActionConfirmCard';
import { OraBookResultCard } from './OraBookResultCard';
import { OraMarkdown } from './OraMarkdown';

interface OraAssistantWidgetProps {
  pageTitle?: string;
}

const LANGUAGE_OPTIONS: { code: OraLanguage; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'hi', label: 'हिन्दी (Hindi)', short: 'हि' },
  { code: 'kn', label: 'ಕನ್ನಡ (Kannada)', short: 'ಕ' },
  { code: 'mr', label: 'मराठी (Marathi)', short: 'म' },
];

function formatIstClock(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: INDIA_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
    .format(d)
    .toUpperCase();
}

function OraMonogramIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Architectural open-folio + dialogue emblem */}
      <circle cx="14" cy="14" r="11.5" stroke="currentColor" strokeWidth="1.75" opacity="0.9" />
      <path
        d="M8.5 18.2V10.8C8.5 10.1 9.1 9.6 9.8 9.7C11.4 9.9 12.8 10.6 14 11.7C15.2 10.6 16.6 9.9 18.2 9.7C18.9 9.6 19.5 10.1 19.5 10.8V18.2C18 18.3 15.6 18.8 14 19.8C12.4 18.8 10 18.3 8.5 18.2Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M14 11.7V19.6" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function OraAssistantWidget({ pageTitle }: OraAssistantWidgetProps) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [status, setStatus] = useState<OraAssistantStatus | null>(null);
  const [language, setLanguage] = useState<OraLanguage>('en');
  const [personalizedEnabled, setPersonalizedEnabled] = useState(true);

  const [conversations, setConversations] = useState<OraConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<OraMessage[]>([]);

  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [submittingActionMsgId, setSubmittingActionMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Reset ORA conversation UI whenever authenticated user changes (strict user isolation)
  useEffect(() => {
    setConversations([]);
    setActiveConversationId(null);
    setMessages([]);
    setShowHistory(false);
    setInputValue('');
  }, [user?.id, user?.role]);

  // Poll ORA health status on mount and when opened
  useEffect(() => {
    let active = true;
    assistantApi
      .getStatus()
      .then((res) => {
        if (active) setStatus(res);
      })
      .catch(() => {
        if (active) {
          setStatus({
            available: false,
            provider: 'gemini',
            timestampIst: new Date().toISOString(),
            message: 'ORA assistant status unavailable.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [isOpen, user?.id]);

  // Load user's conversation list when widget opens
  const refreshConversations = useCallback(async () => {
    if (!user) return;
    try {
      const list = await assistantApi.listConversations();
      setConversations(list);
    } catch {
      // Ignore quietly; chat will surface real errors if needed
    }
  }, [user]);

  useEffect(() => {
    if (isOpen && user) {
      void refreshConversations();
      setTimeout(() => textareaRef.current?.focus(), 120);
    }
  }, [isOpen, user, refreshConversations]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const roleSubtitle = useMemo(() => {
    if (user?.role === 'ADMIN') return 'Library Operations Assistant';
    if (user?.role === 'FACULTY') return 'Academic Reading Assistant';
    return 'Personal Library Assistant';
  }, [user?.role]);

  const welcomePrompts = useMemo(() => {
    if (!user) return [];
    return getDefaultPromptsForRole(user.role, language);
  }, [user, language]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isSending || !user) return;
      if (text.length > 2000) return;

      const optimisticUserMsg: OraMessage = {
        id: `temp-${Date.now()}`,
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
        messageType: 'TEXT',
      };

      setMessages((prev) => [...prev, optimisticUserMsg]);
      setInputValue('');
      setIsSending(true);
      setShowHistory(false);

      try {
        const res = await assistantApi.chat({
          message: text,
          conversationId: activeConversationId ?? undefined,
          pageContext: `${pageTitle || 'READORA'} (${location.pathname})`,
          preferredLanguage: language,
          personalizedRecommendationsEnabled:
            user.role === 'STUDENT' ? personalizedEnabled : undefined,
        });
        setActiveConversationId(res.conversationId);
        setMessages((prev) => [...prev, res.message]);
        void refreshConversations();
      } catch (err: unknown) {
        const errMsg: OraMessage = {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : 'ORA could not process your request right now. Please try again.',
          createdAt: new Date().toISOString(),
          messageType: 'ERROR',
        };
        setMessages((prev) => [...prev, errMsg]);
      } finally {
        setIsSending(false);
        setTimeout(() => textareaRef.current?.focus(), 60);
      }
    },
    [
      activeConversationId,
      isSending,
      language,
      location.pathname,
      pageTitle,
      personalizedEnabled,
      refreshConversations,
      user,
    ]
  );

  const handleConfirmAction = async (
    messageId: string,
    decision: 'CONFIRM' | 'CANCEL',
    publishImmediately?: boolean
  ) => {
    if (!activeConversationId) return;
    setSubmittingActionMsgId(messageId);
    try {
      const res = await assistantApi.confirmAction({
        conversationId: activeConversationId,
        messageId,
        decision,
        publishImmediately,
      });
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                actionStatus: res.actionStatus,
                actionResultMessage: res.resultMessage,
              }
            : m
        )
      );
    } catch (err: unknown) {
      const errText =
        err instanceof Error ? err.message : 'Unable to complete action right now.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                actionStatus: 'FAILED',
                actionResultMessage: errText,
              }
            : m
        )
      );
    } finally {
      setSubmittingActionMsgId(null);
    }
  };

  const handleSelectConversation = async (id: string) => {
    try {
      const conv = await assistantApi.getConversation(id);
      setActiveConversationId(conv.id);
      setMessages(conv.messages);
      setShowHistory(false);
    } catch {
      // Ignore if deleted
    }
  };

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setMessages([]);
    setShowHistory(false);
    setTimeout(() => textareaRef.current?.focus(), 60);
  };

  const handleClearChat = async () => {
    if (activeConversationId) {
      try {
        await assistantApi.clearConversation(activeConversationId);
        void refreshConversations();
      } catch {
        // Continue clearing local messages
      }
    }
    setMessages([]);
  };

  const handleDeleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await assistantApi.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch {
      // Ignore
    }
  };

  const handleCopyMessage = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId((curr) => (curr === msgId ? null : curr)), 1800);
    } catch {
      // Clipboard unavailable in insecure context
    }
  };

  const handleFeedback = async (msgId: string, feedback: 'UP' | 'DOWN') => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, feedback } : m))
    );
    if (activeConversationId) {
      try {
        await assistantApi.submitFeedback(activeConversationId, msgId, feedback);
      } catch {
        // Keep UI feedback state
      }
    }
  };

  const handleViewBookDetails = (bookId: string) => {
    if (!user) return;
    if (user.role === 'ADMIN') {
      navigate(`/admin/books/${bookId}`);
    } else if (user.role === 'FACULTY') {
      navigate('/faculty/catalog');
    } else {
      navigate(`/student/books/${bookId}`);
    }
    if (window.innerWidth < 640) {
      setIsOpen(false);
    }
  };

  const handleRequestReserveBook = (book: OraBookCard) => {
    void sendMessage(`Reserve "${book.title}"`);
  };

  const handleRequestBookSeat = (seat: OraSeatCard) => {
    const slotNote = seat.slotLabel ? ` for ${seat.slotLabel}` : '';
    void sendMessage(`Book study seat ${seat.seatCode} on ${seat.floor}${slotNote}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(inputValue);
    }
  };

  if (!user) return null;

  const isOnline = status ? status.available : true;

  return (
    <>
      {/* Floating Bottom-Right ORA Launcher */}
      {!isOpen && (
        <div className="fixed right-4 bottom-4 z-40 sm:right-6 sm:bottom-6 print:hidden">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Open ORA – READORA Intelligent Library Assistant"
            title="Ask ORA — Your Library. One Conversation Away."
            className="group relative flex items-center gap-2.5 rounded-full border border-[#2C4558] bg-[#172B3A] py-2.5 pr-4 pl-3.5 text-white shadow-[0_10px_28px_rgba(23,43,58,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1E3648] hover:shadow-[0_14px_34px_rgba(23,43,58,0.34)] focus:outline-none focus:ring-2 focus:ring-[#55796F] focus:ring-offset-2"
          >
            <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[#243E52] text-[#F5F4EF]">
              <OraMonogramIcon className="h-5 w-5 transition-transform duration-200 group-hover:scale-105" />
              <span
                aria-hidden="true"
                className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#172B3A] ${
                  isOnline ? 'bg-[#6DB69E]' : 'bg-[#D68B6B]'
                }`}
              />
            </span>
            <div className="flex flex-col items-start text-left">
              <span className="text-[13px] font-semibold tracking-wide text-[#F5F4EF]">
                Ask ORA
              </span>
              <span className="hidden text-[10px] text-[#B7C7C1] sm:block">
                Library Assistant
              </span>
            </div>
          </button>
        </div>
      )}

      {/* Expandable Floating ORA Chat Window */}
      {isOpen && (
        <section
          role="dialog"
          aria-label="ORA – READORA Intelligent Library Assistant"
          className={`fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#F5F4EF] shadow-[0_20px_60px_rgba(23,43,58,0.28)] sm:inset-auto sm:right-6 sm:bottom-6 sm:rounded-2xl sm:border sm:border-[#D7D2C6] print:hidden ${
            isExpanded
              ? 'sm:h-[min(760px,88vh)] sm:w-[min(580px,calc(100vw-3rem))]'
              : 'sm:h-[min(650px,84vh)] sm:w-[min(430px,calc(100vw-3rem))]'
          }`}
        >
          {/* Header */}
          <header className="flex shrink-0 items-center justify-between gap-2 bg-[#172B3A] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#233D50] text-[#F5F4EF]">
                <OraMonogramIcon className="h-5 w-5" />
                <span
                  className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#172B3A] ${
                    isOnline ? 'bg-[#6DB69E]' : 'bg-[#D68B6B]'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-[14px] font-semibold tracking-wide text-[#F5F4EF]">
                    ORA
                  </h2>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      isOnline
                        ? 'bg-[#264742] text-[#BFE5D6]'
                        : 'bg-[#4E312B] text-[#F2C3B5]'
                    }`}
                  >
                    {isOnline ? 'Online' : 'Unavailable'}
                  </span>
                </div>
                <p className="truncate text-[11px] text-[#C1CFD6]">
                  READORA Assistant · {roleSubtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleNewConversation}
                title="New conversation"
                aria-label="New conversation"
                className="rounded-md p-1.5 text-[#D1DCE0] transition-colors hover:bg-[#233D50] hover:text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                title="Conversation history"
                aria-label="Conversation history"
                className={`rounded-md p-1.5 transition-colors ${
                  showHistory
                    ? 'bg-[#55796F] text-white'
                    : 'text-[#D1DCE0] hover:bg-[#233D50] hover:text-white'
                }`}
              >
                <History className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                title={isExpanded ? 'Compact view' : 'Expand window'}
                aria-label={isExpanded ? 'Compact view' : 'Expand window'}
                className="hidden rounded-md p-1.5 text-[#D1DCE0] transition-colors hover:bg-[#233D50] hover:text-white sm:inline-flex"
              >
                {isExpanded ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Minimize"
                aria-label="Minimize ORA"
                className="rounded-md p-1.5 text-[#D1DCE0] transition-colors hover:bg-[#233D50] hover:text-white"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close"
                aria-label="Close ORA"
                className="rounded-md p-1.5 text-[#D1DCE0] transition-colors hover:bg-[#233D50] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Sub-header controls: Language, Student Privacy Toggle, Clear Chat */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E3E0D6] bg-white px-3.5 py-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-[#55796F]" />
              <label htmlFor="ora-lang-select" className="sr-only">
                Assistant Language
              </label>
              <select
                id="ora-lang-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as OraLanguage)}
                className="rounded border border-[#DFDCD2] bg-[#FAF9F5] px-2 py-0.5 text-[11px] font-medium text-[#172B3A] focus:border-[#55796F] focus:outline-none"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2.5">
              {user.role === 'STUDENT' && (
                <button
                  type="button"
                  onClick={() => setPersonalizedEnabled((v) => !v)}
                  title="Control whether ORA uses your department, semester, and borrowing history for recommendations"
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    personalizedEnabled
                      ? 'bg-[#E7EFEA] text-[#2F564B]'
                      : 'bg-[#EFECE4] text-[#5B6366]'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  <span>{personalizedEnabled ? 'Personalized: On' : 'Personalized: Off'}</span>
                </button>
              )}

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="text-[11px] font-medium text-[#6B7275] transition-colors hover:text-[#8E3B2E]"
                >
                  Clear chat
                </button>
              )}
            </div>
          </div>

          {/* Main Body (either History Drawer or Chat Messages) */}
          <div className="relative flex-1 overflow-y-auto">
            {showHistory ? (
              <div className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="text-[13px] font-semibold text-[#172B3A]">
                      Conversation History
                    </h3>
                    <p className="text-[11px] text-[#5B6366]">
                      Private to your {user.role.toLowerCase()} account ({user.fullName})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleNewConversation}
                    className="inline-flex items-center gap-1 rounded-md bg-[#172B3A] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#223C50]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New</span>
                  </button>
                </div>

                {conversations.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#D6D1C5] bg-white p-6 text-center">
                    <p className="text-[12px] font-medium text-[#172B3A]">
                      No saved conversations yet
                    </p>
                    <p className="mt-1 text-[11px] text-[#5B6366]">
                      Start asking ORA about books, reservations, study seats, or reports.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {conversations.map((conv) => (
                      <li key={conv.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectConversation(conv.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                            activeConversationId === conv.id
                              ? 'border-[#55796F] bg-[#EDF3F0]'
                              : 'border-[#E4E1D8] bg-white hover:border-[#C9C4B7]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12px] font-semibold text-[#172B3A]">
                              {conv.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#5B6366]">
                              {conv.messageCount} messages · {formatIstClock(conv.updatedAt)} IST
                            </p>
                          </div>
                          <span
                            role="button"
                            tabIndex={0}
                            aria-label={`Delete conversation ${conv.title}`}
                            onClick={(e) => handleDeleteConversation(conv.id, e)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                void handleDeleteConversation(
                                  conv.id,
                                  e as unknown as React.MouseEvent
                                );
                              }
                            }}
                            className="rounded p-1 text-[#7B8285] hover:bg-[#F5E9E4] hover:text-[#8E3B2E]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="space-y-4 p-4">
                {/* Offline Notice Banner if AI provider is unavailable */}
                {status && !status.available && (
                  <div className="flex items-start gap-2 rounded-lg border border-[#E5C5BC] bg-[#FDF4F2] p-3 text-[12px] text-[#84352A]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">ORA AI service is currently unavailable</p>
                      <p className="mt-0.5 text-[11px]">
                        {status.message ||
                          'Please verify GEMINI_API_KEY configuration. All READORA library modules continue working normally.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Empty / Welcome State */}
                {messages.length === 0 && (
                  <div className="space-y-4 pt-1">
                    <div className="rounded-xl border border-[#E4E1D8] bg-white p-4">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#172B3A] text-[#F5F4EF]">
                          <OraMonogramIcon className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-[13px] font-semibold text-[#172B3A]">
                            Namaste, {user.fullName.split(' ')[0]}
                          </p>
                          <p className="text-[11px] text-[#55796F]">
                            Your Library. One Conversation Away.
                          </p>
                        </div>
                      </div>
                      <p className="mt-3 text-[12.5px] leading-relaxed text-[#42494C]">
                        {user.role === 'ADMIN'
                          ? 'Ask me for live borrowing trends, department activity, INR fine totals, reservation queues, floor occupancy, or maintenance summaries grounded directly in READORA.'
                          : user.role === 'FACULTY'
                            ? 'Ask me to find syllabus references, check copy availability, review incomplete reading collections, or draft a course reading list for your confirmation.'
                            : 'Ask me to search books, check live shelf availability, find quiet study seats, track your due dates and INR fines, or recommend readings for your course.'}
                      </p>
                    </div>

                    <div>
                      <p className="mb-2 text-[11px] font-semibold tracking-wider text-[#5B6366] uppercase">
                        Suggested Questions
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {welcomePrompts.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            disabled={isSending}
                            onClick={() => void sendMessage(prompt)}
                            className="rounded-lg border border-[#DBD7CC] bg-white px-3 py-1.5 text-left text-[12px] text-[#172B3A] transition-colors hover:border-[#55796F] hover:bg-[#EDF3F0] disabled:opacity-50"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Messages */}
                {messages.map((msg, msgIndex) => {
                  const isUser = msg.role === 'user';
                  const isError = msg.messageType === 'ERROR';
                  const prevUserPrompt =
                    isError && msgIndex > 0 && messages[msgIndex - 1]?.role === 'user'
                      ? messages[msgIndex - 1].content
                      : null;

                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#172B3A] px-3.5 py-2.5 text-[13px] leading-relaxed text-white shadow-xs">
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                          <p className="mt-1 text-right text-[10px] text-[#B7C7C1]">
                            {formatIstClock(msg.createdAt)} IST
                          </p>
                        </div>
                      </div>
                    );
                  }

                  const primarySource = msg.sources?.[0];
                  const groundingBadge =
                    msg.groundingType === 'DATABASE'
                      ? 'Database'
                      : msg.groundingType === 'MIXED'
                        ? 'Database + Guidance'
                        : 'General';

                  return (
                    <div key={msg.id} className="flex items-start gap-2">
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#172B3A] text-[#F5F4EF]">
                        <OraMonogramIcon className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div
                          className={`rounded-2xl rounded-tl-sm border px-3.5 py-3 shadow-xs ${
                            isError
                              ? 'border-[#E5C5BC] bg-[#FDF4F2] text-[#84352A]'
                              : 'border-[#E4E1D8] bg-white text-[#262B2D]'
                          }`}
                        >
                          {isError ? (
                            <div className="space-y-2 text-[12.5px]">
                              <div className="flex items-start gap-2">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <p className="leading-relaxed">{msg.content}</p>
                              </div>
                              {prevUserPrompt && (
                                <button
                                  type="button"
                                  disabled={isSending}
                                  onClick={() => void sendMessage(prevUserPrompt)}
                                  className="rounded-md border border-[#D8B4AA] bg-white px-2.5 py-1 text-[11px] font-medium text-[#84352A] transition-colors hover:bg-[#FAF0ED] disabled:opacity-50"
                                >
                                  Retry question
                                </button>
                              )}
                            </div>
                          ) : (
                            <OraMarkdown content={msg.content} />
                          )}

                          {/* Structured Book Cards */}
                          {msg.bookCards && msg.bookCards.length > 0 && (
                            <div className="mt-3 space-y-2">
                              {msg.bookCards.map((book) => (
                                <OraBookResultCard
                                  key={book.bookId}
                                  book={book}
                                  userRole={user.role}
                                  onViewDetails={handleViewBookDetails}
                                  onRequestReserve={handleRequestReserveBook}
                                  disabled={isSending}
                                />
                              ))}
                            </div>
                          )}

                          {/* Structured Study Seat Cards */}
                          {msg.seatCards && msg.seatCards.length > 0 && (
                            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {msg.seatCards.map((seat) => (
                                <div
                                  key={seat.seatId}
                                  className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] p-2.5"
                                >
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#172B3A]">
                                      <Armchair className="h-3.5 w-3.5 text-[#55796F]" />
                                      {seat.seatCode}
                                    </span>
                                    <span
                                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                        seat.status === 'AVAILABLE'
                                          ? 'bg-[#E5F1EB] text-[#285947]'
                                          : seat.status === 'RESERVED'
                                            ? 'bg-[#F6EBD8] text-[#8B5E1E]'
                                            : 'bg-[#F5E9E4] text-[#8E3B2E]'
                                      }`}
                                    >
                                      {seat.status === 'OCCUPIED'
                                        ? 'Verified Occupied'
                                        : seat.status}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[11px] text-[#4E5659]">
                                    {seat.floor} · {seat.zone}
                                  </p>
                                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-[#5B6366]">
                                    {seat.isQuietZone && <span>Quiet Zone</span>}
                                    {seat.hasPowerOutlet && (
                                      <span className="inline-flex items-center gap-0.5">
                                        <Zap className="h-2.5 w-2.5 text-[#55796F]" />
                                        Power
                                      </span>
                                    )}
                                  </div>
                                  {user.role === 'STUDENT' &&
                                    !msg.pendingAction &&
                                    seat.status !== 'UNAVAILABLE' && (
                                      <button
                                        type="button"
                                        disabled={isSending}
                                        onClick={() => handleRequestBookSeat(seat)}
                                        className="mt-2 w-full rounded bg-[#172B3A] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#223C50] disabled:opacity-50"
                                      >
                                        Book this seat
                                      </button>
                                    )}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Explicit Action Confirmation Card */}
                          {msg.pendingAction && (
                            <OraActionConfirmCard
                              action={msg.pendingAction}
                              status={msg.actionStatus || 'PENDING'}
                              resultMessage={msg.actionResultMessage}
                              isSubmitting={submittingActionMsgId === msg.id}
                              onConfirm={(publish) =>
                                void handleConfirmAction(msg.id, 'CONFIRM', publish)
                              }
                              onCancel={() => void handleConfirmAction(msg.id, 'CANCEL')}
                            />
                          )}

                          {/* Grounded Source Attribution & Utility Bar */}
                          {!isError && (
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EDE6] pt-2 text-[10.5px] text-[#666F73]">
                              <div className="flex flex-wrap items-center gap-1.5 leading-snug">
                                <Database className="h-3 w-3 shrink-0 text-[#55796F]" />
                                <span>
                                  Source: {primarySource?.label || 'READORA Library Database'} · Updated at{' '}
                                  {formatIstClock(primarySource?.timestampIso || msg.createdAt)} IST
                                </span>
                                <span className="shrink-0 rounded bg-[#F5F4EF] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#3D5F56]">
                                  {groundingBadge}
                                </span>
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleCopyMessage(msg.id, msg.content)}
                                  title="Copy response"
                                  aria-label="Copy response"
                                  className="rounded p-1 text-[#6E777A] hover:bg-[#F5F4EF] hover:text-[#172B3A]"
                                >
                                  {copiedMsgId === msg.id ? (
                                    <Check className="h-3.5 w-3.5 text-[#3C7B63]" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleFeedback(msg.id, 'UP')}
                                  title="Helpful response"
                                  aria-label="Mark response helpful"
                                  className={`rounded p-1 transition-colors ${
                                    msg.feedback === 'UP'
                                      ? 'bg-[#E5F1EB] text-[#285947]'
                                      : 'text-[#6E777A] hover:bg-[#F5F4EF] hover:text-[#172B3A]'
                                  }`}
                                >
                                  <ThumbsUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleFeedback(msg.id, 'DOWN')}
                                  title="Not helpful"
                                  aria-label="Mark response not helpful"
                                  className={`rounded p-1 transition-colors ${
                                    msg.feedback === 'DOWN'
                                      ? 'bg-[#F5E9E4] text-[#8E3B2E]'
                                      : 'text-[#6E777A] hover:bg-[#F5F4EF] hover:text-[#172B3A]'
                                  }`}
                                >
                                  <ThumbsDown className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Follow-up Suggestion Chips */}
                        {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.suggestedFollowUps.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                disabled={isSending}
                                onClick={() => void sendMessage(chip)}
                                className="rounded-lg border border-[#DCD8CD] bg-white px-2.5 py-1 text-left text-[11px] font-medium text-[#172B3A] transition-colors hover:border-[#55796F] hover:bg-[#EDF3F0] disabled:opacity-50"
                              >
                                {chip}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Typing / Loading Indicator */}
                {isSending && (
                  <div className="flex items-start gap-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#172B3A] text-[#F5F4EF]">
                      <OraMonogramIcon className="h-4 w-4" />
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#E4E1D8] bg-white px-3.5 py-2.5 text-[12px] text-[#556165]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#55796F]" />
                      <span>ORA is checking the READORA library database…</span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Input Composer */}
          <footer className="shrink-0 border-t border-[#E3E0D6] bg-white p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(inputValue);
              }}
              className="flex items-end gap-2"
            >
              <div className="flex-1">
                <label htmlFor="ora-chat-input" className="sr-only">
                  Ask ORA a library question
                </label>
                <textarea
                  id="ora-chat-input"
                  ref={textareaRef}
                  rows={1}
                  maxLength={2000}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    language === 'hi'
                      ? 'किताबें, सीट या जुर्माने के बारे में पूछें…'
                      : language === 'kn'
                        ? 'ಪುಸ್ತಕ, ಸೀಟು ಅಥವಾ ದಂಡದ ಬಗ್ಗೆ ಕೇಳಿ…'
                        : language === 'mr'
                          ? 'पुस्तके, जागा किंवा दंडाबद्दल विचारा…'
                          : 'Ask ORA about books, seats, or fines…'
                  }
                  disabled={isSending}
                  className="max-h-28 min-h-[40px] w-full resize-none rounded-xl border border-[#D8D4C9] bg-[#FAF9F5] px-3 py-2 text-[13px] leading-5 text-[#262B2D] placeholder:text-[#7A8386] focus:border-[#55796F] focus:bg-white focus:outline-none disabled:opacity-60"
                />
              </div>

              <button
                type="submit"
                disabled={isSending || !inputValue.trim()}
                aria-label="Send message to ORA"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#172B3A] text-white transition-colors hover:bg-[#223C50] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
            <p className="mt-1.5 flex items-center justify-between text-[10px] text-[#7A8386]">
              <span>Enter to send · Shift+Enter for new line</span>
              <span>Grounded in live READORA records</span>
            </p>
          </footer>
        </section>
      )}
    </>
  );
}
