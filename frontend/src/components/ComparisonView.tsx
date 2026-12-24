import type { ComparisonResult } from '../api/types';

interface Props {
  companyNames: string[];
  result: ComparisonResult;
}

export function ComparisonView({ companyNames, result }: Props) {
  return (
    <div className="space-y-10">
      {/* The verdict first, the evidence after it */}
      <section className="border-l-2 border-accent pl-5">
        <h2 className="text-2xl font-medium">Recommendation</h2>
        <p className="prose-report mt-2">{result.recommendation}</p>
      </section>

      <section>
        <h2 className="text-2xl font-medium">How they differ</h2>
        <p className="prose-report mt-2">{result.summary}</p>
      </section>

      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Side-by-side comparison">
        <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-text-primary">
              <td className="w-40" />
              {companyNames.map((name, i) => (
                <th key={i} scope="col" className="px-4 py-3 font-serif text-lg font-medium">{name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row, i) => (
              <tr key={i} className="border-b border-border align-top">
                <th scope="row" className="py-3 pr-4 font-medium text-text-muted">{row.dimension}</th>
                {companyNames.map((name, col) => {
                  // By position: the model may reword a name, and two sessions can share one
                  const cell = row.cells.length === companyNames.length
                    ? row.cells[col]
                    : row.cells.find((c) => c.company === name);
                  return <td key={col} className="px-4 py-3 leading-relaxed">{cell?.value ?? 'No data'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
