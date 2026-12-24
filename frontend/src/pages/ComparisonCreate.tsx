import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { ColumnsIcon, CheckIcon, ArrowRightIcon } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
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
    <motion.div
      className="max-w-3xl mx-auto px-4 py-6 sm:px-6 sm:py-8 space-y-6"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div>
        <div className="flex items-center gap-2 mb-1">
          <ColumnsIcon className="w-5 h-5 text-accent" />
          <h1 className="text-xl sm:text-2xl font-semibold text-text-primary tracking-tight">Compare Companies</h1>
        </div>
        <p className="text-sm text-text-muted">
          Select 2–3 completed research sessions to generate a side-by-side comparison.
        </p>
      </div>

      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 rounded-xl skeleton" />
          ))}
        </div>
      )}

      {!isLoading && completedSessions.length < 2 && (
        <div className="bg-warning/10 border border-warning/25 rounded-xl p-4 text-sm text-warning">
          You need at least 2 completed sessions to compare.{' '}
          <Link to="/new" className="underline hover:text-warning/80">Run more research first →</Link>
        </div>
      )}

      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {completedSessions.map((s, i) => {
            const checked = selected.includes(s.id);
            const disabled = !checked && selected.length >= MAX_SELECTION;
            const order = selected.indexOf(s.id);
            return (
              <motion.li
                key={s.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <label
                  className={cn(
                    'flex items-start gap-3 px-4 py-3 rounded-xl border cursor-pointer transition-all',
                    checked
                      ? 'border-accent/40 bg-accent/5'
                      : 'border-border hover:border-border-active bg-bg-surface',
                    disabled && 'opacity-40 cursor-not-allowed',
                  )}
                >
                  {/* Custom checkbox */}
                  <div className={cn(
                    'mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors',
                    checked ? 'bg-accent border-accent' : 'border-border bg-raised',
                  )}>
                    {checked && <CheckIcon className="w-3 h-3 text-white" strokeWidth={2.5} />}
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggle(s.id)}
                      className="sr-only"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-text-primary">{s.company_name}</p>
                      <StatusBadge status={s.status} />
                    </div>
                    <p className="text-xs text-text-muted mt-0.5 truncate">{s.objective}</p>
                  </div>

                  {checked && (
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-accent/20 text-accent text-[10px] font-bold flex items-center justify-center">
                      {order + 1}
                    </span>
                  )}
                </label>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      <div className="flex items-center gap-3">
        <Button
          onClick={() => mutation.mutate()}
          disabled={selected.length < 2 || mutation.isPending}
        >
          {mutation.isPending ? (
            <><span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />Comparing…</>
          ) : (
            <><ArrowRightIcon className="w-4 h-4" />Compare {selected.length < 2 ? '' : `${selected.length} companies`}</>
          )}
        </Button>

        <AnimatePresence>
          {mutation.isError && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-sm text-danger"
            >
              {(mutation.error as Error).message}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {pastComparisons.length > 0 && (
        <div className="pt-4 border-t border-border-subtle">
          <p className="text-[10px] font-semibold text-text-dim uppercase tracking-widest mb-3">Past Comparisons</p>
          <ul className="space-y-1">
            {pastComparisons.map((c) => (
              <li key={c.id}>
                <Link
                  to={`/compare/${c.id}`}
                  className="flex items-center justify-between px-3 py-2 rounded-lg text-sm text-text-muted hover:text-text-primary hover:bg-raised transition-colors"
                >
                  <span>{c.company_names.join(' vs. ')}</span>
                  <ArrowRightIcon className="w-3.5 h-3.5 opacity-40" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </motion.div>
  );
}
