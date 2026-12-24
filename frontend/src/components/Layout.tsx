import { useCallback, useEffect, useState } from 'react';
import { MenuIcon } from 'lucide-react';
import { Logo } from './Logo';
import { Sidebar } from './Sidebar';

export function Layout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen md:flex">
      {sidebarOpen && (
        <div className="fixed inset-0 z-20 bg-text-primary/40 md:hidden" onClick={closeSidebar} />
      )}

      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-bg px-4 py-3 md:hidden">
          <button onClick={() => setSidebarOpen(true)} className="rounded p-1.5 hover:bg-raised" aria-label="Open menu">
            <MenuIcon className="h-5 w-5" />
          </button>
          <Logo className="text-xl" />
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
