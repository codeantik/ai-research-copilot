import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { StatusBadge } from './StatusBadge';

export function Sidebar() {
  const { id: activeId } = useParams<{ id: string }>();

  const { data: sessions = [], isLoading, isError } = useQuery({
    queryKey: ['sessions'],
    queryFn: api.listSessions,
    refetchInterval: 5000,
  });

  return (
    <aside className="w-64 flex-shrink-0 bg-gray-900 text-white flex flex-col min-h-screen">
      <div className="px-4 py-5 border-b border-gray-700">
        <h1 className="text-base font-semibold text-white">Research Copilot</h1>
        <p className="text-xs text-gray-400 mt-0.5">AI-powered company research</p>
      </div>

      <div className="px-3 py-3">
        <Link
          to="/new"
          className="flex items-center gap-2 w-full px-3 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Research
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide px-1 mb-2">
          History
        </p>

        {isLoading && (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-gray-800 rounded-lg animate-pulse" />
            ))}
          </div>
        )}

        {isError && (
          <p className="text-xs text-red-400 px-1">Failed to load sessions.</p>
        )}

        {!isLoading && sessions.length === 0 && (
          <p className="text-xs text-gray-500 px-1">No past sessions.</p>
        )}

        <ul className="space-y-1">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link
                to={`/sessions/${s.id}`}
                className={`block px-3 py-2.5 rounded-lg transition-colors group ${
                  s.id === activeId
                    ? 'bg-gray-700'
                    : 'hover:bg-gray-800'
                }`}
              >
                <p className="text-sm font-medium text-white truncate">{s.company_name}</p>
                <p className="text-xs text-gray-400 truncate mt-0.5">{s.objective}</p>
                <div className="mt-1.5">
                  <StatusBadge status={s.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
