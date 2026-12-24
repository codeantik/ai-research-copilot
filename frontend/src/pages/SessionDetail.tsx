import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { PlayIcon, RefreshCwIcon, DownloadIcon, FileTextIcon, Share2Icon, CheckIcon, UserIcon } from 'lucide-react';
import { api } from '../api/client';
import { useRunSession } from '../hooks/useRunSession';
import { ProgressTimeline } from '../components/ProgressTimeline';
import { ReportView } from '../components/ReportView';
import { ChatPanel } from '../components/ChatPanel';
import { StatusBadge } from '../components/StatusBadge';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';

export function SessionDetail() {
  const { id } = useParams<{ id: string }>();
  // Keyed so one session's run progress never carries over to another
  return <SessionDetailView key={id} id={id!} />;
}

function SessionDetailView({ id }: { id: string }) {
  const queryClient = useQueryClient();

  const { data: session, isLoading, isError, error } = useQuery({
    queryKey: ['session', id],
    queryFn: () => api.getSession(id),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'running' ? 2000 : false;
    },
  });

  const { events, runState, error: streamError, startRun } = useRunSession(id);
  const [copied, setCopied] = useState(false);

  const shareMutation = useMutation({
    mutationFn: () => api.createShareLink(id),
    onSuccess: async (data) => {
      const shareUrl = `${window.location.origin}/share/${data.share_token}`;
      void queryClient.invalidateQueries({ queryKey: ['session', id] });
      try {
        await navigator.clipboard.writeText(shareUrl);
      } catch {
        // Clipboard is unavailable over plain HTTP or when permission is denied
        window.prompt('Copy this link:', shareUrl);
        return;
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    },
  });

  // Also refetch once the run has started, so the cached status turns to "running"
  // and polling picks the run up if the user leaves this page and comes back.
  const runStarted = events.length > 0;
  useEffect(() => {
    if (runStarted || runState === 'done' || runState === 'error') {
      void queryClient.invalidateQueries({ queryKey: ['session', id] });
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    }
  }, [runStarted, runState, id, queryClient]);

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-12 space-y-4">
        {[40, 200, 120].map((h, i) => (
          <div key={i} className="skeleton rounded-xl" style={{ height: h }} />
        ))}
      </div>
    );
  }

  if (isError || !session) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-12">
        <div className="bg-danger/10 border border-danger/30 rounded-xl p-6">
          <p className="text-sm text-danger">
            {(error as Error)?.message ?? 'Session not found.'}
          </p>
          <Link to="/new" className="text-sm text-accent hover:underline mt-2 inline-block">
            Create a new session →
          </Link>
        </div>
      </div>
    );
  }

  const isStreaming = runState === 'streaming';
  const canRun = session.status !== 'running' && !isStreaming;
  // A failed re-run keeps the previous report
  const showReport = !!session.report;

  return (
    <motion.div
      className="max-w-3xl mx-auto px-4 py-6 sm:px-6 sm:py-8 space-y-4 sm:space-y-5"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-semibold text-text-primary tracking-tight truncate">
              {session.company_name}
            </h1>
            <StatusBadge status={session.status} size="md" />
          </div>
          <p className="text-xs text-text-dim mt-1 font-mono truncate">{session.website}</p>
          <div className="mt-2 flex items-start gap-1.5">
            <span className="text-xs font-medium text-text-dim flex-shrink-0 mt-0.5">Objective</span>
            <span className="text-xs text-border-active flex-shrink-0">—</span>
            <span className="text-xs text-text-muted italic leading-relaxed">{session.objective}</span>
          </div>
          {session.persona && (
            <div className="mt-1.5 flex items-center gap-1.5">
              <UserIcon className="w-3 h-3 text-text-dim flex-shrink-0" />
              <span className="text-xs text-text-dim">{session.persona}</span>
            </div>
          )}
        </div>

        <div className="flex-shrink-0 flex items-center gap-2">
          {showReport && (
            <>
              <Button variant="secondary" size="sm" asChild>
                <a href={api.reportMarkdownUrl(session.id)} download>
                  <DownloadIcon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Markdown</span>
                </a>
              </Button>
              <Button variant="secondary" size="sm" asChild>
                <a href={api.reportPdfUrl(session.id)} download>
                  <FileTextIcon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">PDF</span>
                </a>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void shareMutation.mutate()}
                disabled={shareMutation.isPending}
                title="Copy shareable link"
              >
                {copied ? (
                  <><CheckIcon className="w-3.5 h-3.5 text-success" /><span className="hidden sm:inline">Copied!</span></>
                ) : (
                  <><Share2Icon className="w-3.5 h-3.5" /><span className="hidden sm:inline">Share</span></>
                )}
              </Button>
            </>
          )}
          <Button
            onClick={() => void startRun()}
            disabled={!canRun}
            size="sm"
          >
            {isStreaming ? (
              <><RefreshCwIcon className="w-3.5 h-3.5 animate-spin-slow" />Running…</>
            ) : session.status !== 'pending' ? (
              <><RefreshCwIcon className="w-3.5 h-3.5" />Re-run</>
            ) : (
              <><PlayIcon className="w-3.5 h-3.5" />Run</>
            )}
          </Button>
        </div>
      </div>

      {/* Workflow progress */}
      <ProgressTimeline events={events} runState={runState} error={streamError} />

      {/* Status prompts */}
      {session.status === 'pending' && runState === 'idle' && (
        <InfoBox variant="neutral">
          Session created. Click <strong>Run</strong> above to start the research workflow.
        </InfoBox>
      )}
      {session.status === 'failed' && runState === 'idle' && (
        <InfoBox variant="danger">
          The previous run failed. Click <strong>Re-run</strong> to try again.
        </InfoBox>
      )}

      {/* Report */}
      {showReport && session.report && (
        <ReportView report={session.report} />
      )}

      {/* Chat */}
      {showReport && (
        <ChatPanel sessionId={session.id} />
      )}
    </motion.div>
  );
}

function InfoBox({
  variant,
  children,
}: {
  variant: 'neutral' | 'danger';
  children: React.ReactNode;
}) {
  return (
    <div className={cn(
      'rounded-xl border p-4 text-sm',
      variant === 'danger'
        ? 'bg-danger/10 border-danger/30 text-danger'
        : 'bg-accent/10 border-accent/25 text-text-muted',
    )}>
      {children}
    </div>
  );
}
