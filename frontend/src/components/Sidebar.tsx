import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { StatusBadge } from './StatusBadge';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: Props) {
  const { id: activeId } = useParams<{ id: string }>();
  const location = useLocation();

  // Close drawer on route change (user tapped a link)
  useEffect(() => {
    onClose();
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: sessions = [], isLoading, isError } = useQuery({
    queryKey: ['sessions'],
    queryFn: api.listSessions,
    refetchInterval: 5000,
  });

  return (
    <aside
      className={[
        // Base — full-height column
        'flex flex-col bg-gray-900 text-white min-h-screen',
        // Mobile: fixed drawer that slides in from the left
        'fixed inset-y-0 left-0 z-30 w-72',
        'transform transition-transform duration-200 ease-in-out',
        isOpen ? 'translate-x-0' : '-translate-x-full',
        // Desktop: static in the flex flow, no translation
        'md:relative md:w-64 md:flex-shrink-0 md:translate-x-0',
      ].join(' ')}
    >
      {/* Header */}
      <div className="px-4 py-5 border-b border-gray-700 flex items-center justify-between gap-2 flex-shrink-0">
        <div>
          <h1 className="text-base font-semibold text-white">Research Copilot</h1>
          <p className="text-xs text-gray-400 mt-0.5">AI-powered company research</p>
        </div>
        {/* Close button — mobile only */}
        <button
          onClick={onClose}
          className="md:hidden p-1.5 rounded-lg text-gray-400 hover:bg-gray-700 transition-colors flex-shrink-0"
          aria-label="Close menu"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* New Research / Compare buttons */}
      <div className="px-3 py-3 flex-shrink-0 space-y-2">
        <Link
          to="/new"
          className="flex items-center gap-2 w-full px-3 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
        >
          <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Research
        </Link>
        <Link
          to="/compare"
          className="flex items-center gap-2 w-full px-3 py-2 text-sm font-medium text-gray-200 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
        >
          <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10l-4-4m4 4l4-4m2 4V7m0 10l4-4m-4 4l-4-4" />
          </svg>
          Compare
        </Link>
      </div>

      {/* Session list */}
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
                className={`block px-3 py-2.5 rounded-lg transition-colors ${
                  s.id === activeId ? 'bg-gray-700' : 'hover:bg-gray-800'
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
