import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { MessageResponse } from '../api/types';

interface Props {
  sessionId: string;
}

function Message({ msg }: { msg: MessageResponse }) {
  const isUser = msg.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 text-sm leading-relaxed ${
          isUser
            ? 'bg-blue-600 text-white rounded-br-sm'
            : 'bg-gray-100 text-gray-800 rounded-bl-sm'
        }`}
      >
        <p className="whitespace-pre-wrap">{msg.content}</p>
      </div>
    </div>
  );
}

export function ChatPanel({ sessionId }: Props) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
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
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || mutation.isPending) return;
    setInput('');
    mutation.mutate(text);
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 flex flex-col" style={{ minHeight: '360px' }}>
      <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-gray-100 flex-shrink-0">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Follow-Up Chat</h2>
        <p className="text-xs text-gray-400 mt-0.5">Ask questions about the report above</p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 space-y-3" style={{ maxHeight: '400px' }}>
        {isLoading && (
          <p className="text-sm text-gray-400 text-center py-4">Loading messages…</p>
        )}

        {!isLoading && messages.length === 0 && (
          <div className="text-center py-8">
            <p className="text-sm text-gray-400">No messages yet.</p>
            <p className="text-xs text-gray-300 mt-1">
              Ask anything about the research report.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <Message key={msg.id} msg={msg} />
        ))}

        {mutation.isPending && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-2.5">
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                    style={{ animationDelay: `${i * 150}ms` }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="px-3 py-3 sm:px-4 border-t border-gray-100 flex-shrink-0">
        {mutation.isError && (
          <p className="text-xs text-red-500 mb-2">{mutation.error?.message}</p>
        )}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about the report…"
            className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent min-w-0"
            disabled={mutation.isPending}
          />
          <button
            type="submit"
            disabled={!input.trim() || mutation.isPending}
            className="bg-blue-600 text-white text-sm font-medium px-3 sm:px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex-shrink-0"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
