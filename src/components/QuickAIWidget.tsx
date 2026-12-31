import React, { useState } from 'react';
import { ArrowUpRight, Loader2, MessageSquare, Send, X } from 'lucide-react';
import type { ScoutChatMessage } from '../types/exelsa';
import { MarkdownContent } from './MarkdownContent';

interface QuickAIWidgetProps {
  messages: ScoutChatMessage[];
  isLoading: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onOpenFullScout: () => void;
}

export const QuickAIWidget: React.FC<QuickAIWidgetProps> = ({
  messages,
  isLoading,
  onSendMessage,
  onOpenFullScout,
}) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    setText('');
    await onSendMessage(trimmed);
  };

  const recent = messages.slice(-4);

  return (
    <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40">
      {open ? (
        <div className="w-[min(360px,calc(100vw-2rem))] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] shadow-2xl overflow-hidden flex flex-col max-h-[460px]">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 px-4 py-3">
            <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
              Quick Ask · Gemini Scout
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenFullScout();
                }}
                aria-label="Expand AI Scout full view"
                className="rounded p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close quick AI widget"
                className="rounded p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs min-h-[160px]">
            {recent.length === 0 ? (
              <p className="text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Ask anything about opportunities, deadlines, financial aid, or essays without leaving this page.
              </p>
            ) : (
              recent.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg px-3 py-2 ${
                    m.role === 'user'
                      ? 'bg-indigo-700 text-white ml-6'
                      : m.isError
                        ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900'
                        : 'bg-neutral-100 dark:bg-[#0F131A] text-neutral-800 dark:text-neutral-200 mr-2'
                  }`}
                >
                  {m.role === 'user' || m.isError ? (
                    <p>{m.content}</p>
                  ) : (
                    <MarkdownContent content={m.content.slice(0, 500) + (m.content.length > 500 ? '…' : '')} className="text-xs" />
                  )}
                </div>
              ))
            )}
            {isLoading && (
              <div className="flex items-center gap-1.5 text-neutral-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Searching...
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-neutral-200 dark:border-neutral-800 p-2.5"
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ask Exelsa Scout..."
              aria-label="Quick ask Gemini Scout"
              className="flex-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0B0D11] px-2.5 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-indigo-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !text.trim()}
              aria-label="Send quick question"
              className="rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 p-2 text-white cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open quick AI Scout widget"
          className="inline-flex items-center gap-2 rounded-full bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
          Ask AI
        </button>
      )}
    </div>
  );
};
