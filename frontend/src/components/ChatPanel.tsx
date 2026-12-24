import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { SendIcon } from 'lucide-react';
import { api } from '../api/client';
import type { MessageResponse } from '../api/types';
import { cn } from '../lib/utils';

interface Props {
  sessionId: string;
}

function Message({ msg, index }: { msg: MessageResponse; index: number }) {
  const isUser = msg.role === 'user';
  return (
    <motion.div
      className={cn('flex', isUser ? 'justify-end' : 'justify-start')}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay: index * 0.03 }}
    >
      <div
        className={cn(
          'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
          isUser
            ? 'bg-accent text-white rounded-br-sm'
            : 'bg-raised border border-border-subtle text-text-primary rounded-bl-sm',
        )}
      >
        <p className="whitespace-pre-wrap">{msg.content}</p>
      </div>
    </motion.div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex justify-start">
      <div className="bg-raised border border-border-subtle rounded-2xl rounded-bl-sm px-4 py-3">
        <div className="flex gap-1 items-center">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-1.5 h-1.5 bg-text-dim rounded-full"
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ChatPanel({ sessionId }: Props) {
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['messages', sessionId],
    queryFn: () => api.getMessages(sessionId),
    refetchInterval: false,
  });

  const mutation = useMutation({
    mutationFn: (message: string) => api.sendChat(sessionId, { message }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['messages', sessionId] });
    },
    onError: (_err, message) => setInput((current) => current || message), // don't lose the question
  });

  useEffect(() => {
    // Scroll the list only; scrollIntoView would drag the whole page past the report
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, mutation.isPending]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || mutation.isPending) return;
    setInput('');
    mutation.mutate(text);
  };

  return (
    <div className="bg-bg-surface border border-accent/20 rounded-xl flex flex-col" style={{ minHeight: '360px', maxHeight: '600px' }}>
      {/* Header */}
      <div
        className="px-5 py-4 border-b border-accent/15 flex-shrink-0"
        style={{ background: 'linear-gradient(135deg, rgb(167 139 250 / 0.07) 0%, transparent 70%)' }}
      >
        <h2 className="text-xs font-semibold text-accent uppercase tracking-widest">Follow-up Chat</h2>
        <p className="text-xs text-text-muted mt-0.5">Ask questions grounded in the report above</p>
      </div>

      {/* Messages */}
      <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-3 min-h-0">
        {isLoading && (
          <p className="text-xs text-text-dim text-center py-6">Loading…</p>
        )}

        {!isLoading && messages.length === 0 && (
          <div className="text-center py-10">
            <p className="text-sm text-text-muted">No messages yet.</p>
            <p className="text-xs text-text-dim mt-1">Ask anything about the research above.</p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((msg, i) => (
            <Message key={msg.id} msg={msg} index={i} />
          ))}
        </AnimatePresence>

        {mutation.isPending && <TypingIndicator />}
      </div>

      {/* Input */}
      <div className="px-3 py-3 sm:px-4 border-t border-border-subtle flex-shrink-0">
        <AnimatePresence>
          {mutation.isError && (
            <motion.p
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="text-xs text-danger mb-2"
            >
              {mutation.error?.message}
            </motion.p>
          )}
        </AnimatePresence>
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about the report…"
            className={cn(
              'flex-1 text-sm bg-raised border border-border rounded-lg px-3 py-2',
              'text-text-primary placeholder:text-text-dim',
              'focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent/50 transition-colors',
              'min-w-0',
            )}
          />
          <button
            type="submit"
            disabled={!input.trim() || mutation.isPending}
            className={cn(
              'flex items-center justify-center w-9 h-9 rounded-lg flex-shrink-0 transition-all',
              'bg-accent text-white hover:bg-accent/90 active:scale-95',
              'disabled:opacity-40 disabled:cursor-not-allowed',
            )}
            aria-label="Send"
          >
            <SendIcon className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
