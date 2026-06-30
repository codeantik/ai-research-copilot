import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from './components/Layout';
import { SessionCreate } from './pages/SessionCreate';
import { SessionDetail } from './pages/SessionDetail';
import { ComparisonCreate } from './pages/ComparisonCreate';
import { ComparisonDetail } from './pages/ComparisonDetail';
import { ShareView } from './pages/ShareView';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public share view — no sidebar */}
          <Route path="/share/:token" element={<ShareView />} />

          {/* Authenticated app shell with sidebar */}
          <Route
            path="*"
            element={
              <Layout>
                <Routes>
                  <Route path="/" element={<Navigate to="/new" replace />} />
                  <Route path="/new" element={<SessionCreate />} />
                  <Route path="/sessions/:id" element={<SessionDetail />} />
                  <Route path="/compare" element={<ComparisonCreate />} />
                  <Route path="/compare/:id" element={<ComparisonDetail />} />
                </Routes>
              </Layout>
            }
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
