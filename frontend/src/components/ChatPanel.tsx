import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { Button } from './ui/button';
import { cn } from '../lib/utils';

interface Props {
  sessionId: string;
}

function Message({ role, children }: { role: string; children: React.ReactNode }) {
  const isUser = role === 'user';
  return (
    <div className={cn('max-w-[60ch] whitespace-pre-wrap', isUser
      ? 'ml-auto w-fit rounded bg-raised px-3.5 py-2 text-sm'
      : 'font-serif text-[1.0625rem] leading-relaxed')}
    >
      {children}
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
    <section className="max-w-[46rem]">
      <h2 className="text-2xl font-medium">Ask about this briefing</h2>
      <p className="mt-1 text-sm text-text-muted">Answers come only from the report above.</p>

      <div ref={listRef} className="max-h-[32rem] space-y-5 overflow-y-auto py-5" aria-live="polite">
        {isLoading && <div className="h-10 skeleton" />}
        {messages.map((msg) => <Message key={msg.id} role={msg.role}>{msg.content}</Message>)}
        {mutation.isPending && (
          <>
            <Message role="user">{mutation.variables}</Message>
            <p className="animate-pulse text-sm text-text-dim">Reading the report…</p>
          </>
        )}
      </div>

      {mutation.isError && (
        <p className="notice mb-3 border-danger text-danger" role="alert">{mutation.error.message}</p>
      )}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a follow-up question"
          aria-label="Ask a follow-up question"
          className="field min-w-0 flex-1"
        />
        <Button type="submit" className="h-auto" disabled={!input.trim() || mutation.isPending}>Ask</Button>
      </form>
    </section>
  );
}
