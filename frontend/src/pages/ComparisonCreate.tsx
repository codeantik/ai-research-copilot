import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';

const MAX_SELECTION = 3;

export function ComparisonCreate() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['sessions'],
    queryFn: api.listSessions,
  });

  const { data: pastComparisons = [] } = useQuery({
    queryKey: ['comparisons'],
    queryFn: api.listComparisons,
  });

  const completedSessions = sessions.filter((s) => s.status === 'complete');

  const mutation = useMutation({
    mutationFn: () => api.createComparison({ session_ids: selected }),
    onSuccess: (comparison) => {
      void queryClient.invalidateQueries({ queryKey: ['comparisons'] });
      navigate(`/compare/${comparison.id}`);
    },
  });

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_SELECTION) return prev;
      return [...prev, id];
    });
  }

  return (
    <div className="page max-w-3xl space-y-8">
      <header>
        <h1 className="text-4xl font-medium tracking-tight">Compare companies</h1>
        <p className="mt-2 text-text-muted">Pick two or three finished briefings to see them side by side.</p>
      </header>

      {isLoading && <div className="h-40 skeleton" />}

      {!isLoading && completedSessions.length < 2 && (
        <p className="notice border-warning text-text-muted">
          You need at least two finished briefings. <Link to="/new" className="link">Start one</Link>
        </p>
      )}

      {completedSessions.length > 0 && (
        <ul className="divide-y divide-border border-y border-border">
          {completedSessions.map((s) => {
            const checked = selected.includes(s.id);
            const disabled = !checked && selected.length >= MAX_SELECTION;
            return (
              <li key={s.id}>
                <label className={cn('flex items-start gap-4 px-2 py-4', disabled ? 'opacity-50' : 'cursor-pointer hover:bg-raised/60', checked && 'bg-raised')}>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={() => toggle(s.id)}
                    className="mt-1.5 h-4 w-4 flex-shrink-0 accent-accent"
                  />
                  <span className="min-w-0">
                    <span className="block font-serif text-xl font-medium leading-tight">{s.company_name}</span>
                    <span className="mt-0.5 block truncate text-sm text-text-muted">{s.objective}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <div className="space-y-3">
        <Button onClick={() => mutation.mutate()} disabled={selected.length < 2 || mutation.isPending}>
          {mutation.isPending ? 'Comparing…' : selected.length < 2 ? 'Compare' : `Compare ${selected.length} companies`}
        </Button>
        {mutation.isError && (
          <p className="notice border-danger text-danger" role="alert">{mutation.error.message}</p>
        )}
      </div>

      {pastComparisons.length > 0 && (
        <section>
          <h2 className="text-2xl font-medium">Past comparisons</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {pastComparisons.map((c) => (
              <li key={c.id}><Link to={`/compare/${c.id}`} className="link">{c.company_names.join(' vs. ')}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
