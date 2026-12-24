import { motion } from 'framer-motion';
import { SparklesIcon } from 'lucide-react';
import type { ComparisonResult } from '../api/types';
import { cn } from '../lib/utils';

interface Props {
  companyNames: string[];
  result: ComparisonResult;
}

const COL_COLORS = [
  'text-accent border-accent/25',
  'text-[#22c55e] border-[#22c55e]/25',
  'text-warning border-warning/25',
];

export function ComparisonView({ companyNames, result }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4"
    >
      {/* Summary */}
      <div className="bg-bg-surface border border-border rounded-xl p-5 sm:p-6">
        <p className="text-[10px] font-semibold text-text-dim uppercase tracking-widest mb-3">Summary</p>
        <p className="text-sm text-text-primary leading-relaxed whitespace-pre-wrap">{result.summary}</p>
      </div>

      {/* Comparison table */}
      <div className="bg-bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-4 py-3 text-[10px] font-semibold text-text-dim uppercase tracking-widest w-36 flex-shrink-0">
                  Dimension
                </th>
                {companyNames.map((name, i) => (
                  <th
                    key={i}
                    className={cn(
                      'text-left px-4 py-3 text-sm font-semibold border-l border-border-subtle',
                      COL_COLORS[i] ?? 'text-text-primary border-border-subtle',
                    )}
                  >
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row, i) => (
                <tr
                  key={i}
                  className={cn(
                    'border-b border-border-subtle last:border-0 transition-colors',
                    i % 2 === 0 ? 'bg-transparent' : 'bg-raised/40',
                  )}
                >
                  <td className="px-4 py-3 text-xs font-medium text-text-muted align-top whitespace-nowrap">
                    {row.dimension}
                  </td>
                  {companyNames.map((name, col) => {
                    // By position: the model may reword a name, and two sessions can share one
                    const cell = row.cells.length === companyNames.length
                      ? row.cells[col]
                      : row.cells.find((c) => c.company === name);
                    return (
                      <td key={col} className="px-4 py-3 text-sm text-text-primary align-top border-l border-border-subtle">
                        {cell?.value ?? <span className="text-text-dim">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recommendation */}
      <div className="bg-bg-surface border border-accent/25 rounded-xl p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-3">
          <SparklesIcon className="w-4 h-4 text-accent" />
          <p className="text-xs font-semibold text-accent uppercase tracking-widest">Recommendation</p>
        </div>
        <p className="text-sm text-text-primary leading-relaxed whitespace-pre-wrap">{result.recommendation}</p>
      </div>
    </motion.div>
  );
}
