import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';

const MAX_SELECTION = 3;

export function ComparisonCreate() {
  const navigate = useNavigate();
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
    onSuccess: (comparison) => navigate(`/compare/${comparison.id}`),
  });

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_SELECTION) return prev;
      return [...prev, id];
    });
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:px-6 sm:py-8 space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Compare Companies</h1>
        <p className="text-sm text-gray-500 mt-1">
          Select 2–3 completed research sessions to generate a side-by-side comparison.
        </p>
      </div>

      {isLoading && <p className="text-sm text-gray-500">Loading sessions…</p>}

      {!isLoading && completedSessions.length < 2 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
          You need at least 2 completed sessions to compare. Run more research first.
        </div>
      )}

      <ul className="space-y-2">
        {completedSessions.map((s) => {
          const checked = selected.includes(s.id);
          const disabled = !checked && selected.length >= MAX_SELECTION;
          return (
            <li key={s.id}>
              <label
                className={`flex items-start gap-3 px-4 py-3 rounded-lg border cursor-pointer transition-colors ${
                  checked ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggle(s.id)}
                  className="mt-1"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-gray-900">{s.company_name}</p>
                    <StatusBadge status={s.status} />
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{s.objective}</p>
                </div>
              </label>
            </li>
          );
        })}
      </ul>

      <button
        onClick={() => mutation.mutate()}
        disabled={selected.length < 2 || mutation.isPending}
        className="bg-blue-600 text-white text-sm font-medium px-4 py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        {mutation.isPending ? 'Comparing…' : `Compare ${selected.length || ''} ${selected.length === 1 ? 'company' : 'companies'}`}
      </button>

      {mutation.isError && (
        <p className="text-sm text-red-600">{(mutation.error as Error).message}</p>
      )}

      {pastComparisons.length > 0 && (
        <div className="pt-4 border-t border-gray-200">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
            Past Comparisons
          </h2>
          <ul className="space-y-1">
            {pastComparisons.map((c) => (
              <li key={c.id}>
                <Link
                  to={`/compare/${c.id}`}
                  className="block px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  {c.company_names.join(' vs. ')}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
