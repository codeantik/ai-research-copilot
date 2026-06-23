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

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-12">
        <div className="space-y-4 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="h-48 bg-gray-100 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !comparison) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-12">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6">
          <p className="text-sm text-red-700">
            {(error as Error)?.message ?? 'Comparison not found.'}
          </p>
          <Link to="/compare" className="text-sm text-red-600 underline mt-2 inline-block">
            Start a new comparison
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:px-6 sm:py-8 space-y-4 sm:space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
            {comparison.company_names.join(' vs. ')}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Compared on {new Date(comparison.created_at).toLocaleString()}
          </p>
        </div>
        <Link
          to="/compare"
          className="flex-shrink-0 text-sm font-medium px-3 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors"
        >
          New Comparison
        </Link>
      </div>

      <ComparisonView companyNames={comparison.company_names} result={comparison.result} />
    </div>
  );
}
