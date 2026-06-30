import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { PlusIcon } from 'lucide-react';
import { api } from '../api/client';
import { ComparisonView } from '../components/ComparisonView';
import { Button } from '../components/ui/button';

export function ComparisonDetail() {
  const { id } = useParams<{ id: string }>();

  const { data: comparison, isLoading, isError, error } = useQuery({
    queryKey: ['comparison', id],
    queryFn: () => api.getComparison(id!),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-12 space-y-4">
        {[48, 260, 80].map((h, i) => (
          <div key={i} className="skeleton rounded-xl" style={{ height: h }} />
        ))}
      </div>
    );
  }

  if (isError || !comparison) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-12">
        <div className="bg-danger/10 border border-danger/30 rounded-xl p-6">
          <p className="text-sm text-danger">
            {(error as Error)?.message ?? 'Comparison not found.'}
          </p>
          <Link to="/compare" className="text-sm text-accent hover:underline mt-2 inline-block">
            Start a new comparison →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="max-w-3xl mx-auto px-4 py-6 sm:px-6 sm:py-8 space-y-4 sm:space-y-5"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-text-primary tracking-tight">
            {comparison.company_names.join(' vs. ')}
          </h1>
          <p className="text-xs text-text-dim mt-1 font-mono">
            {new Date(comparison.created_at).toLocaleString()}
          </p>
        </div>
        <Button variant="secondary" size="sm" asChild>
          <Link to="/compare">
            <PlusIcon className="w-3.5 h-3.5" />
            New Comparison
          </Link>
        </Button>
      </div>

      <ComparisonView companyNames={comparison.company_names} result={comparison.result} />
    </motion.div>
  );
}
