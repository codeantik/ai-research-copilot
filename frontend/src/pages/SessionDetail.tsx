import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { useRunSession } from '../hooks/useRunSession';
import { ProgressTimeline } from '../components/ProgressTimeline';
import { ReportView } from '../components/ReportView';
import { ChatPanel } from '../components/ChatPanel';
import { StatusBadge } from '../components/StatusBadge';

export function SessionDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const {
    data: session,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['session', id],
    queryFn: () => api.getSession(id!),
    enabled: !!id,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'running' ? 2000 : false;
    },
  });

  const { events, runState, error: streamError, startRun } = useRunSession(id!);

  // Refresh session data after any run outcome so the button re-enables immediately.
  useEffect(() => {
    if (runState === 'done' || runState === 'error') {
      void queryClient.invalidateQueries({ queryKey: ['session', id] });
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    }
  }, [runState, id, queryClient]);

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-12">
        <div className="space-y-4 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="h-4 bg-gray-100 rounded w-2/3" />
          <div className="h-48 bg-gray-100 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !session) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-12">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6">
          <p className="text-sm text-red-700">
            {(error as Error)?.message ?? 'Session not found.'}
          </p>
          <Link to="/new" className="text-sm text-red-600 underline mt-2 inline-block">
            Create a new session
          </Link>
        </div>
      </div>
    );
  }

  const isStreaming = runState === 'streaming';
  const canRun = session.status !== 'running' && !isStreaming;
  const showReport = !!session.report && session.status === 'complete';
  const showChat = showReport;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:px-6 sm:py-8 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 truncate">
              {session.company_name}
            </h1>
            <StatusBadge status={session.status} size="md" />
          </div>
          <p className="text-xs sm:text-sm text-gray-500 mt-1 break-all">{session.website}</p>
          <div className="mt-2 flex items-start gap-1.5">
            <span className="text-xs font-medium text-gray-400 flex-shrink-0 mt-0.5">Objective:</span>
            <span className="text-xs sm:text-sm text-gray-700 italic">{session.objective}</span>
          </div>
        </div>

        <div className="flex-shrink-0 flex items-center gap-2">
          {showReport && (
            <>
              <a
                href={api.reportMarkdownUrl(session.id)}
                download
                className="text-sm font-medium px-3 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors"
              >
                Markdown
              </a>
              <a
                href={api.reportPdfUrl(session.id)}
                download
                className="text-sm font-medium px-3 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors"
              >
                PDF
              </a>
            </>
          )}
          <button
            onClick={() => void startRun()}
            disabled={!canRun}
            className="bg-blue-600 text-white text-sm font-medium px-3 py-2 sm:px-4 rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isStreaming ? 'Running…' : session.status === 'complete' ? 'Re-run' : 'Run'}
          </button>
        </div>
      </div>

      {/* Workflow Progress */}
      <ProgressTimeline
        events={events}
        runState={runState}
        error={streamError}
      />

      {/* Report */}
      {showReport && session.report && (
        <ReportView report={session.report} />
      )}

      {/* Chat */}
      {showChat && (
        <ChatPanel sessionId={session.id} />
      )}

      {/* Prompt to run if pending */}
      {session.status === 'pending' && runState === 'idle' && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 sm:p-6 text-center">
          <p className="text-sm text-blue-700 font-medium">
            Session created. Click <strong>Run</strong> above to start the research workflow.
          </p>
        </div>
      )}

      {/* Failed state */}
      {session.status === 'failed' && runState === 'idle' && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 sm:p-6">
          <p className="text-sm text-red-700 font-medium">
            The previous run failed. Click <strong>Re-run</strong> to try again.
          </p>
        </div>
      )}
    </div>
  );
}
