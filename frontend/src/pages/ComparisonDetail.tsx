import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { ComparisonView } from '../components/ComparisonView';

export function ComparisonDetail() {
  const { id } = useParams<{ id: string }>();

  const { data: comparison, isLoading, isError, error } = useQuery({
    queryKey: ['comparison', id],
    queryFn: () => api.getComparison(id!),
    enabled: !!id,
  });

  if (isLoading) return <div className="page"><div className="h-64 skeleton" /></div>;

  if (isError || !comparison) {
    return (
      <div className="page">
        <h1 className="text-3xl font-medium">This comparison couldn't be opened</h1>
        <p className="mt-2 text-text-muted">{error?.message ?? 'Comparison not found.'}</p>
        <Link to="/compare" className="link mt-4 inline-block text-sm">Start a new comparison</Link>
      </div>
    );
  }

  return (
    <div className="page space-y-8">
      <header>
        <p className="text-sm text-text-dim">{new Date(comparison.created_at).toLocaleString()}</p>
        <h1 className="mt-2 text-4xl font-medium leading-tight tracking-tight">{comparison.company_names.join(' vs. ')}</h1>
        <Link to="/compare" className="link mt-3 inline-block text-sm">New comparison</Link>
      </header>
      <ComparisonView companyNames={comparison.company_names} result={comparison.result} />
    </div>
  );
}
