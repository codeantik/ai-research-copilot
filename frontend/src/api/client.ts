import type {
  ChatRequest,
  ChatResponse,
  CompareRequest,
  ComparisonDetail,
  ComparisonSummary,
  MessageResponse,
  PublicSessionDetail,
  SessionCreate,
  SessionDetail,
  SessionSummary,
  ShareTokenResponse,
} from './types';

const BASE = `${import.meta.env.VITE_API_URL ?? ''}/api`;

async function toError(res: Response): Promise<Error> {
  const { detail } = await res.json().catch(() => ({}));
  // FastAPI sends a string for HTTPException, a list of issues for a 422
  const message = Array.isArray(detail)
    ? detail.map((d) => `${d.loc?.at(-1)}: ${d.msg}`).join('; ')
    : detail;
  return new Error(message || res.statusText || `Request failed (${res.status})`);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    throw await toError(res);
  }
  return res.json() as Promise<T>;
}

export const api = {
  createSession: (data: SessionCreate) =>
    request<SessionSummary>('/sessions', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  listSessions: () => request<SessionSummary[]>('/sessions'),

  getSession: (id: string) => request<SessionDetail>(`/sessions/${id}`),

  getMessages: (id: string) => request<MessageResponse[]>(`/sessions/${id}/messages`),

  sendChat: (id: string, data: ChatRequest) =>
    request<ChatResponse>(`/sessions/${id}/chat`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  reportMarkdownUrl: (id: string) => `${BASE}/sessions/${id}/report.md`,
  reportPdfUrl: (id: string) => `${BASE}/sessions/${id}/report.pdf`,

  createShareLink: (id: string) =>
    request<ShareTokenResponse>(`/sessions/${id}/share`, { method: 'POST' }),

  getSharedSession: (token: string) =>
    request<PublicSessionDetail>(`/share/${token}`),

  createComparison: (data: CompareRequest) =>
    request<ComparisonDetail>('/compare', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  listComparisons: () => request<ComparisonSummary[]>('/compare'),

  getComparison: (id: string) => request<ComparisonDetail>(`/compare/${id}`),

  /**
   * Streams SSE events from POST /api/sessions/{id}/run.
   * Native EventSource only supports GET; fetch + ReadableStream handles POST SSE.
   * Calls onEvent for each parsed SSE data frame, onDone when the stream closes.
   */
  streamRun: async (
    id: string,
    onEvent: (event: import('./types').SSEEvent) => void,
    signal: AbortSignal,
  ): Promise<void> => {
    const res = await fetch(`${BASE}/sessions/${id}/run`, {
      method: 'POST',
      signal,
    });

    if (!res.ok) {
      throw await toError(res);
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            if (data) {
              try {
                onEvent(JSON.parse(data) as import('./types').SSEEvent);
              } catch {
                // skip malformed frame
              }
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  },
};
