import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { Logo } from '../components/Logo';
import { ReportView } from '../components/ReportView';

export function ShareView() {
  const { token } = useParams<{ token: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['share', token],
    queryFn: () => api.getSharedSession(token!),
    enabled: !!token,
  });

  return (
    <div className="min-h-screen">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-10">
          <Logo />
          <Link to="/new" className="link text-sm">Write your own</Link>
        </div>
      </header>

      <main className="page space-y-8">
        {isLoading && <div className="h-64 skeleton" />}

        {isError && (
          <div>
            <h1 className="text-3xl font-medium">This shared link doesn't work</h1>
            <p className="mt-2 text-text-muted">Check that you copied the whole link, or ask for a new one.</p>
          </div>
        )}

        {data && (
          <>
            <div>
              <p className="break-all text-sm text-text-dim">{data.website}</p>
              <h1 className="mt-2 break-words text-4xl font-medium leading-[1.05] tracking-tight sm:text-5xl">{data.company_name}</h1>
              <p className="mt-3 max-w-[60ch] font-serif text-xl italic leading-snug text-text-muted">{data.objective}</p>
            </div>
            {data.report
              ? <ReportView report={data.report} />
              : <p className="notice border-warning text-text-muted">This briefing isn't finished yet.</p>}
          </>
        )}
      </main>
    </div>
  );
}
