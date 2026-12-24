import { useEffect, useRef } from 'react';
import { Link, useLocation, useMatch } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { PlusIcon, ColumnsIcon, ClockIcon } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from './StatusBadge';
import { cn } from '../lib/utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: Props) {
  // useParams is empty here: the sidebar renders outside the nested <Routes>
  const activeId = useMatch('/sessions/:id')?.params.id;
  const location = useLocation();
  const prevPath = useRef(location.pathname);

  useEffect(() => {
    if (location.pathname !== prevPath.current) {
      prevPath.current = location.pathname;
      onClose();
    }
  }, [location.pathname, onClose]);

  const { data: sessions = [], isLoading, isError } = useQuery({
    queryKey: ['sessions'],
    queryFn: api.listSessions,
    refetchInterval: 5000,
  });

  return (
    <aside
      className={cn(
        'flex flex-col bg-bg-surface min-h-screen border-r border-accent/15',
        // Mobile: slide-in drawer
        'fixed inset-y-0 left-0 z-30 w-72',
        'transform transition-transform duration-200 ease-in-out will-change-transform',
        isOpen ? 'translate-x-0' : '-translate-x-full',
        // Desktop: static in flex flow
        'md:relative md:w-64 md:flex-shrink-0 md:translate-x-0',
      )}
    >
      {/* Brand */}
      <div
        className="px-4 py-5 border-b border-accent/10 flex items-center justify-between gap-2 flex-shrink-0"
        style={{ background: 'linear-gradient(135deg, rgb(167 139 250 / 0.07) 0%, transparent 65%)' }}
      >
        <Link to="/new" className="flex items-center gap-2.5 group">
          <div className="w-7 h-7 rounded-md bg-accent/15 border border-accent/40 flex items-center justify-center group-hover:bg-accent/25 transition-colors shadow-glow-sm">
            <SignalIcon className="w-4 h-4 text-accent" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text-primary leading-none tracking-tight">Signal</p>
            <p className="text-[10px] text-text-dim mt-0.5 leading-none">AI Research Copilot</p>
          </div>
        </Link>
        <button
          onClick={onClose}
          className="md:hidden p-1.5 rounded text-text-dim hover:text-text-muted hover:bg-raised transition-colors"
          aria-label="Close menu"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Action buttons */}
      <div className="px-3 py-3 flex-shrink-0 space-y-1">
        <NavButton to="/new" icon={<PlusIcon className="w-4 h-4" />} active={location.pathname === '/new'}>
          New Research
        </NavButton>
        <NavButton to="/compare" icon={<ColumnsIcon className="w-4 h-4" />} active={location.pathname.startsWith('/compare')}>
          Compare
        </NavButton>
      </div>

      {/* History */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 min-h-0">
        <div className="flex items-center gap-1.5 px-1 mb-2 mt-1">
          <ClockIcon className="w-3 h-3 text-text-dim" />
          <p className="text-[10px] font-semibold text-text-dim uppercase tracking-widest">History</p>
        </div>

        {isLoading && (
          <div className="space-y-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 rounded-lg skeleton" />
            ))}
          </div>
        )}

        {isError && (
          <p className="text-xs text-danger/70 px-1">Failed to load sessions.</p>
        )}

        {!isLoading && sessions.length === 0 && (
          <p className="text-xs text-text-dim px-1 py-2">No past sessions yet.</p>
        )}

        <ul className="space-y-0.5">
          <AnimatePresence initial={false}>
            {sessions.map((s, i) => (
              <motion.li
                key={s.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.15, delay: i * 0.03 }}
              >
                <Link
                  to={`/sessions/${s.id}`}
                  className={cn(
                    'relative block px-3 py-2.5 rounded-lg transition-colors group',
                    s.id === activeId
                      ? 'text-text-primary'
                      : 'text-text-muted hover:text-text-primary hover:bg-accent/5',
                  )}
                >
                  {s.id === activeId && (
                    <motion.div
                      layoutId="sidebar-active"
                      className="absolute inset-0 rounded-lg bg-accent/10 border border-accent/25"
                      transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                    />
                  )}
                  <div className="relative">
                    <p className="text-sm font-medium truncate">{s.company_name}</p>
                    <p className="text-xs text-text-dim truncate mt-0.5">{s.objective}</p>
                    <div className="mt-1.5">
                      <StatusBadge status={s.status} />
                    </div>
                  </div>
                </Link>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>
    </aside>
  );
}

function NavButton({
  to,
  icon,
  active,
  children,
}: {
  to: string;
  icon: React.ReactNode;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className={cn(
        'flex items-center gap-2.5 w-full px-3 py-2 text-sm font-medium rounded-lg transition-colors',
        active
          ? 'bg-accent text-white shadow-glow-sm'
          : 'text-text-muted hover:text-text-primary hover:bg-raised',
      )}
    >
      {icon}
      {children}
    </Link>
  );
}

function SignalIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h3m12 0h3M12 3v3m0 12v3" />
      <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" opacity={0.6} />
      <path strokeLinecap="round" d="M6.34 6.34a8 8 0 0 0 0 11.32M17.66 6.34a8 8 0 0 1 0 11.32" />
      <path strokeLinecap="round" d="M8.46 8.46a5 5 0 0 0 0 7.07M15.54 8.46a5 5 0 0 1 0 7.07" />
    </svg>
  );
}
