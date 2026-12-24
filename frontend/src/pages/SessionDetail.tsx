import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { CheckIcon, DownloadIcon, LinkIcon } from 'lucide-react';
import { api } from '../api/client';
import { useRunSession } from '../hooks/useRunSession';
import { ProgressTimeline } from '../components/ProgressTimeline';
import { ReportView } from '../components/ReportView';
import { ChatPanel } from '../components/ChatPanel';
import { StatusBadge } from '../components/StatusBadge';
import { Button } from '../components/ui/button';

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
    return <div className="page space-y-4"><div className="h-12 w-1/2 skeleton" /><div className="h-64 skeleton" /></div>;
  }

  if (isError || !session) {
    return (
      <div className="page">
        <h1 className="text-3xl font-medium">This briefing couldn't be opened</h1>
        <p className="mt-2 text-text-muted">{error?.message ?? 'Session not found.'}</p>
        <Link to="/new" className="link mt-4 inline-block text-sm">Start a new briefing</Link>
      </div>
    );
  }

  const isStreaming = runState === 'streaming';
  const isRunning = session.status === 'running' || isStreaming;

  return (
    <div className="page space-y-8">
      <header>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-dim">
          <span className="min-w-0 break-all">{session.website}</span>
          <StatusBadge status={isRunning ? 'running' : session.status} />
        </div>
        <h1 className="mt-2 break-words text-4xl font-medium leading-[1.05] tracking-tight sm:text-5xl">{session.company_name}</h1>
        <p className="mt-3 max-w-[60ch] font-serif text-xl italic leading-snug text-text-muted">{session.objective}</p>
        {session.persona && <p className="mt-2 text-sm text-text-dim">Prepared for: {session.persona}</p>}

        <div className="mt-6 flex flex-wrap gap-2">
          <Button
            onClick={() => void startRun()}
            disabled={isRunning}
            variant={session.report ? 'secondary' : 'default'}
          >
            {isRunning ? 'Researching…' : session.status === 'pending' ? 'Start research' : 'Run again'}
          </Button>
          {session.report && (
            <>
              <Button variant="secondary" onClick={() => shareMutation.mutate()} disabled={shareMutation.isPending}>
                {copied ? <CheckIcon className="h-4 w-4" /> : <LinkIcon className="h-4 w-4" />}
                {copied ? 'Link copied' : 'Copy share link'}
              </Button>
              <Button variant="secondary" asChild>
                <a href={api.reportPdfUrl(session.id)} download><DownloadIcon className="h-4 w-4" />PDF</a>
              </Button>
              <Button variant="secondary" asChild>
                <a href={api.reportMarkdownUrl(session.id)} download><DownloadIcon className="h-4 w-4" />Markdown</a>
              </Button>
            </>
          )}
        </div>
        {shareMutation.isError && (
          <p className="notice mt-4 border-danger text-danger" role="alert">{shareMutation.error.message}</p>
        )}
      </header>

      {session.status === 'failed' && runState === 'idle' && (
        <p className="notice border-danger text-danger">
          The last run failed.{session.report ? ' The report below is from an earlier run.' : ' Run it again to get a report.'}
        </p>
      )}
      {(runState !== 'idle' || !session.report) && (
        <ProgressTimeline events={events} runState={runState} error={streamError} />
      )}

      {/* A failed re-run keeps the previous report */}
      {session.report && (
        <>
          <ReportView report={session.report} />
          <ChatPanel sessionId={session.id} />
        </>
      )}
    </div>
  );
}
