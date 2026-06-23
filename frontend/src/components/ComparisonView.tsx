import type { ComparisonResult } from '../api/types';

interface Props {
  companyNames: string[];
  result: ComparisonResult;
}

export function ComparisonView({ companyNames, result }: Props) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Summary</h2>
        <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{result.summary}</p>
      </div>

      <div className="overflow-x-auto -mx-4 sm:mx-0">
        <table className="min-w-full text-sm border-collapse">
          <thead>
            <tr>
              <th className="text-left font-semibold text-gray-500 uppercase text-xs tracking-wide px-3 py-2 border-b border-gray-200">
                Dimension
              </th>
              {companyNames.map((name) => (
                <th
                  key={name}
                  className="text-left font-semibold text-gray-700 px-3 py-2 border-b border-gray-200"
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row, i) => (
              <tr key={i} className="border-b border-gray-100 last:border-0">
                <td className="px-3 py-2.5 font-medium text-gray-600 align-top whitespace-nowrap">
                  {row.dimension}
                </td>
                {companyNames.map((name) => {
                  const cell = row.cells.find((c) => c.company === name);
                  return (
                    <td key={name} className="px-3 py-2.5 text-gray-700 align-top">
                      {cell?.value ?? '—'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 sm:p-4">
        <h3 className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-2">
          Recommendation
        </h3>
        <p className="text-sm text-blue-900 leading-relaxed whitespace-pre-wrap">
          {result.recommendation}
        </p>
      </div>
    </div>
  );
}
