import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { DailyState } from '../hooks/useDailyState';
import {
  buildWorkspaceContext,
  ChatMessage,
  sendGeminiChat,
} from '../lib/geminiChat';
import { getGeminiApiKey, isGeminiConfigured } from '../lib/geminiConfig';

interface GeminiChatBoxProps {
  daily: DailyState;
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
}

const STARTER_PROMPTS = [
  'Test connection & confirm you can read my workspace',
  'Help me prioritize my tasks for today',
  'Suggest what to practice next from my sheets',
];

export const GeminiChatBox: React.FC<GeminiChatBoxProps> = ({
  daily,
  isOpen,
  onToggleOpen,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const hasApiKey = isGeminiConfigured();

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      if (hasApiKey) {
        inputRef.current?.focus();
      }
    }
  }, [isOpen, messages, hasApiKey]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onToggleOpen]);

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || isSending) return;

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text: 'Gemini is not configured on this instance. Set VITE_GEMINI_API_KEY in the project environment or backend config.',
          createdAt: Date.now(),
          isError: true,
        },
      ]);
      return;
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
      createdAt: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!promptText) setInput('');
    setIsSending(true);

    try {
      const { text: replyText, latencyMs } = await sendGeminiChat({
        apiKey,
        messages: nextHistory,
        systemContext: buildWorkspaceContext(daily),
      });

      const botMsg: ChatMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text: replyText,
        createdAt: Date.now(),
        latencyMs,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'model',
        text:
          err instanceof Error
            ? err.message
            : 'Failed to reach Gemini API. Please check your key and connection.',
        createdAt: Date.now(),
        isError: true,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <AnimatePresence mode="wait">
      {!isOpen ? (
        <motion.button
          key="chat-launcher"
          type="button"
          initial={{ opacity: 0, scale: 0.9, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 10 }}
          whileHover={{ y: -2, scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          onClick={() => onToggleOpen(true)}
          aria-label="Open Gemini AI chat"
          className="glass-panel fixed bottom-20 right-3.5 z-40 inline-flex items-center gap-2.5 rounded-full py-2.5 pl-2.5 pr-4 text-xs font-semibold text-neutral-900 sm:text-sm md:bottom-6 md:right-6 md:py-3 md:pl-3.5 md:pr-5 dark:text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-900 text-accent md:h-9 md:w-9 dark:bg-[#F2F1ED] dark:text-[#FF5C35]">
            <Sparkles className="h-4 w-4" />
          </span>
          <span>Dracker AI</span>
          <span
            className={`h-2 w-2 rounded-full ${
              hasApiKey ? 'bg-emerald-500' : 'bg-amber-400'
            }`}
            title={hasApiKey ? 'Gemini connected' : 'Gemini not configured'}
          />
        </motion.button>
      ) : (
        <motion.section
          key="chat-panel"
          aria-label="Gemini AI chat assistant"
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 14 }}
          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
          className={`glass-panel fixed inset-x-3 bottom-20 top-16 z-40 flex flex-col overflow-hidden rounded-3xl transition-[width,height] duration-300 sm:inset-auto sm:bottom-5 sm:right-5 ${
            isExpanded
              ? 'sm:h-[80vh] sm:max-h-[760px] sm:w-[640px]'
              : 'sm:h-[580px] sm:max-h-[82vh] sm:w-[440px]'
          }`}
        >
      {/* Glass Header */}
      <div className="flex items-center justify-between gap-3 border-b border-black/5 px-5 py-4 dark:border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <span className="glass-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-accent">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-bold text-neutral-900 dark:text-white">
                Gemini Agent
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  hasApiKey
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                }`}
              >
                {hasApiKey ? 'Ready' : 'Unconfigured'}
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              gemini-3.5-flash-lite · Workspace-aware
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="glass-pill rounded-xl p-2 text-neutral-500 transition hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsExpanded((e) => !e)}
            title={isExpanded ? 'Collapse chat' : 'Expand chat'}
            aria-label={isExpanded ? 'Collapse chat' : 'Expand chat'}
            className="glass-pill hidden rounded-xl p-2 text-neutral-500 transition hover:text-neutral-900 sm:inline-flex dark:text-neutral-300 dark:hover:text-white"
          >
            {isExpanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onToggleOpen(false)}
            title="Close chat"
            aria-label="Close chat"
            className="glass-pill rounded-xl p-2 text-neutral-500 transition hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center text-center">
            <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-3xl bg-accent/15 text-accent">
              <Bot className="h-7 w-7" />
            </div>
            <p className="text-base font-bold text-neutral-900 dark:text-white">
              Dracker Assistant
            </p>
            <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
              Ask questions, plan your focus blocks, or get recommendations based on your Today tasks and imported sheets.
            </p>

            <div className="mt-5 space-y-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void handleSend(prompt)}
                  disabled={!hasApiKey || isSending}
                  className="glass-card block w-full rounded-2xl px-4 py-2.5 text-left text-xs font-semibold text-neutral-700 transition hover:border-accent/40 hover:text-accent disabled:cursor-not-allowed disabled:opacity-45 dark:text-neutral-200 dark:hover:text-accent"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className={`flex flex-col ${
                    isUser ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? 'rounded-br-md bg-neutral-900 text-white shadow-sm dark:bg-[#F2F1ED] dark:text-neutral-950'
                        : msg.isError
                        ? 'rounded-bl-md border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300'
                        : 'glass-card rounded-bl-md text-neutral-900 dark:text-neutral-100'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.latencyMs !== undefined && !msg.isError && (
                    <span className="mt-1 px-1 text-[10px] font-medium text-neutral-400">
                      {msg.latencyMs}ms
                    </span>
                  )}
                </motion.div>
              );
            })}

            {isSending && (
              <div className="flex items-start">
                <div className="glass-card inline-flex items-center gap-2 rounded-2xl rounded-bl-md px-4 py-3 text-xs font-medium text-neutral-500 dark:text-neutral-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                  Thinking...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="border-t border-black/5 p-4 dark:border-white/10"
      >
        <div className="glass-pill flex items-end gap-2 rounded-2xl p-2">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={
              hasApiKey
                ? 'Message Gemini... (Enter to send)'
                : 'Gemini is not configured in environment/code...'
            }
            disabled={isSending}
            className="max-h-28 min-h-[38px] flex-1 resize-none bg-transparent px-2.5 py-2 text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-none disabled:opacity-50 sm:text-sm dark:text-white dark:placeholder:text-neutral-500"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending || !hasApiKey}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-sm shadow-accent/25 transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
        </motion.section>
      )}
    </AnimatePresence>
  );
};
