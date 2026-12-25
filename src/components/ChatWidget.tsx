import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage, Member } from '../types';

interface ChatWidgetProps {
  messages: ChatMessage[];
  members: Member[];
  activeUserId: string;
  lastReadAt?: string;
  onSendMessage: (text: string) => void;
  onMarkRead: () => void;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function ChatWidget({
  messages,
  members,
  activeUserId,
  lastReadAt,
  onSendMessage,
  onMarkRead,
}: ChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [dismissedMsgId, setDismissedMsgId] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const unreadIncoming = useMemo(() => {
    const cutoff = lastReadAt ? new Date(lastReadAt).getTime() : 0;
    return messages.filter(
      (m) => m.userId !== activeUserId && new Date(m.createdAt).getTime() > cutoff
    );
  }, [messages, activeUserId, lastReadAt]);

  const unreadCount = unreadIncoming.length;
  const latestUnread = unreadIncoming[unreadIncoming.length - 1] ?? null;
  const latestUnreadSender = latestUnread ? memberMap.get(latestUnread.userId) : undefined;
  const showOneLinePreview =
    !open && latestUnread !== null && latestUnread.id !== dismissedMsgId;

  useEffect(() => {
    if (!open) return;
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (unreadCount > 0) {
      onMarkRead();
    }
  }, [open, messages.length, unreadCount, onMarkRead]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const handleSend = () => {
    const text = draft.trim();
    if (!text) return;
    onSendMessage(text);
    setDraft('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!open) {
    return (
      <div className="fixed bottom-5 left-4 z-[950] flex flex-col items-start gap-2">
        {/* Single calm one-line preview above the Chat icon for latest incoming unread message */}
        {showOneLinePreview && latestUnread && (
          <div className="flex max-w-[270px] items-center gap-2 rounded-full border-2 border-stone-900 bg-[#fffdf7] py-1.5 pr-2 pl-3 text-[11.5px] text-stone-900 shadow-[3px_3px_0_0_#1c1917]">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
              title="Open chat"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: latestUnreadSender?.tokenColor ?? '#2563eb' }}
              />
              <span className="shrink-0 font-bold text-slate-900">
                {latestUnreadSender?.displayName ?? 'Message'}:
              </span>
              <span className="truncate text-slate-600">{latestUnread.text.replace(/\s+/g, ' ')}</span>
            </button>
            <button
              type="button"
              onClick={() => setDismissedMsgId(latestUnread.id)}
              className="shrink-0 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title="Dismiss preview"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border-2 border-stone-900 bg-stone-900 px-4 py-2 text-xs font-bold text-[#fffdf7] shadow-[3px_3px_0_0_#78716c] transition hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_0_#78716c]"
        >
          <MessageSquare className="h-4 w-4" />
          <span>Chat</span>
          {unreadCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </button>
      </div>
    );
  }

  let prevDay = '';

  return (
    <div className="fixed bottom-5 left-4 z-[950] flex h-[400px] w-[320px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border-2 border-stone-900 bg-[#faf6eb] shadow-[6px_6px_0_0_#1c1917]">
      {/* Header */}
      <div className="flex items-center justify-between border-b-2 border-stone-900 bg-[#ebe1ca] px-3.5 py-2.5 text-stone-900">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-stone-700" />
          <span className="font-mono-code text-xs font-bold tracking-wider uppercase">Messages</span>
          <div className="ml-1 flex -space-x-1">
            {members.slice(0, 3).map((m) => (
              <span
                key={m.id}
                title={m.displayName}
                className="flex h-4.5 w-4.5 items-center justify-center rounded-full border border-stone-900 text-[8px] font-bold text-white"
                style={{ backgroundColor: m.tokenColor }}
              >
                {m.initials.slice(0, 1)}
              </span>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg p-1 text-stone-700 hover:bg-stone-900/10 hover:text-stone-900"
          title="Minimize chat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages List */}
      <div className="slim-scroll flex-1 space-y-2.5 overflow-y-auto bg-[#faf6eb] px-3 py-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-400">
            <MessageSquare className="mb-2 h-6 w-6 opacity-40" />
            <p className="font-medium text-slate-500">No messages yet</p>
            <p className="mt-0.5 text-[11px]">
              Leave a note anytime — visible when the other user logs in.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const sender = memberMap.get(msg.userId);
            const isMine = msg.userId === activeUserId;
            const day = formatDayLabel(msg.createdAt);
            const showDay = day !== prevDay;
            prevDay = day;

            return (
              <div key={msg.id}>
                {showDay && (
                  <div className="my-2 flex items-center justify-center">
                    <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                      {day}
                    </span>
                  </div>
                )}
                <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                    {!isMine && (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: sender?.tokenColor ?? '#64748b' }}
                      />
                    )}
                    <span className="font-semibold text-slate-500">
                      {sender?.displayName ?? 'User'}
                    </span>
                    <span>{formatTime(msg.createdAt)}</span>
                  </div>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap shadow-xs ${
                      isMine
                        ? 'rounded-tr-sm text-white'
                        : 'rounded-tl-sm border border-slate-200 bg-white text-slate-800'
                    }`}
                    style={
                      isMine
                        ? { backgroundColor: sender?.tokenColor ?? '#0f172a' }
                        : undefined
                    }
                  >
                    {msg.text}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Composer */}
      <div className="flex items-end gap-1.5 border-t-2 border-stone-900 bg-[#ebe1ca] p-2.5">
        <textarea
          ref={inputRef}
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Write a message..."
          className="slim-scroll max-h-20 min-h-[34px] flex-1 resize-none rounded-xl border-2 border-stone-900 bg-[#fffdf7] px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/15"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!draft.trim()}
          title="Send message"
          className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border-2 border-stone-900 bg-stone-900 text-[#fffdf7] transition hover:bg-stone-800 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
