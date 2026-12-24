import { useEffect } from 'react';
import { Link, useLocation, useMatch } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ColumnsIcon, PlusIcon, XIcon } from 'lucide-react';
import { api } from '../api/client';
import { Logo } from './Logo';
import { StatusBadge } from './StatusBadge';
import { cn } from '../lib/utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: Props) {
  // useParams is empty here: the sidebar renders outside the nested <Routes>
  const activeId = useMatch('/sessions/:id')?.params.id;
  const { pathname } = useLocation();

  useEffect(onClose, [pathname, onClose]);

  const { data: sessions = [], isLoading, isError } = useQuery({
    queryKey: ['sessions'],
    queryFn: api.listSessions,
    refetchInterval: 5000,
  });

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-border bg-bg transition-[transform,visibility] duration-200',
        // invisible keeps the closed drawer out of the tab order
        isOpen ? 'translate-x-0' : 'invisible -translate-x-full',
        'md:visible md:sticky md:top-0 md:h-screen md:w-64 md:flex-shrink-0 md:translate-x-0',
      )}
    >
      <div className="flex items-center justify-between px-5 pb-5 pt-6">
        <Link to="/new" aria-label="Signal home"><Logo /></Link>
        <button onClick={onClose} className="rounded p-1.5 hover:bg-raised md:hidden" aria-label="Close menu">
          <XIcon className="h-5 w-5" />
        </button>
      </div>

      <nav className="space-y-0.5 px-3">
        <NavLink to="/new" icon={<PlusIcon className="h-4 w-4" />} active={pathname === '/new'}>New briefing</NavLink>
        <NavLink to="/compare" icon={<ColumnsIcon className="h-4 w-4" />} active={pathname.startsWith('/compare')}>Compare</NavLink>
      </nav>

      <div className="mt-6 min-h-0 flex-1 overflow-y-auto border-t border-border px-3 py-4">
        <h2 className="px-2 pb-2 font-sans text-xs font-medium text-text-dim">Your briefings</h2>

        {isLoading && <div className="mx-2 h-12 skeleton" />}
        {isError && <p className="px-2 text-sm text-danger">Couldn't load briefings.</p>}
        {!isLoading && !isError && sessions.length === 0 && (
          <p className="px-2 text-sm text-text-dim">Nothing here yet.</p>
        )}

        <ul className="space-y-0.5">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link
                to={`/sessions/${s.id}`}
                aria-current={s.id === activeId ? 'page' : undefined}
                className={cn('block rounded px-2 py-2', s.id === activeId ? 'bg-raised' : 'hover:bg-raised/60')}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-medium">{s.company_name}</span>
                  {s.status !== 'complete' && <StatusBadge status={s.status} />}
                </span>
                <span className="mt-0.5 block truncate text-xs text-text-dim">{s.objective}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

function NavLink({ to, icon, active, children }: {
  to: string; icon: React.ReactNode; active: boolean; children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-2.5 rounded px-2 py-2 text-sm',
        active ? 'bg-raised font-medium text-text-primary' : 'text-text-muted hover:bg-raised/60 hover:text-text-primary',
      )}
    >
      {icon}
      {children}
    </Link>
  );
}
