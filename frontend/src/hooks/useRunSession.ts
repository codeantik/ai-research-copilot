import { useCallback, useRef, useState } from 'react';
import { api } from '../api/client';
import type { SSEEvent } from '../api/types';

export type RunState = 'idle' | 'streaming' | 'done' | 'error';

export function useRunSession(sessionId: string) {
  const [events, setEvents] = useState<SSEEvent[]>([]);
  const [runState, setRunState] = useState<RunState>('idle');
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const startRun = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setEvents([]);
    setError(null);
    setRunState('streaming');

    try {
      await api.streamRun(
        sessionId,
        (evt) => setEvents((prev) => [...prev, evt]),
        controller.signal,
      );
      setRunState('done');
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError((err as Error).message);
      setRunState('error');
    }
  }, [sessionId]);

  const cancelRun = useCallback(() => {
    abortRef.current?.abort();
    setRunState('idle');
  }, []);

  return { events, runState, error, startRun, cancelRun };
}
