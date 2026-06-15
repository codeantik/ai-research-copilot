import type { ReportSchema } from '../api/types';

interface Props {
  report: ReportSchema;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-gray-100 pb-5 sm:pb-6 last:border-0 last:pb-0">
      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">{title}</h3>
      {children}
    </div>
  );
}

function Prose({ text }: { text: string }) {
  return (
    <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{text}</p>
  );
}

export function ReportView({ report }: Props) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 space-y-5 sm:space-y-6">
      <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Research Report</h2>

      <Section title="Company Overview">
        <Prose text={report.company_overview} />
      </Section>

      <Section title="Products & Services">
        <Prose text={report.products_and_services} />
      </Section>

      <Section title="Target Customers">
        <Prose text={report.target_customers} />
      </Section>

      <Section title="Business Signals">
        <Prose text={report.business_signals} />
      </Section>

      <Section title="Risks & Challenges">
        <Prose text={report.risks_and_challenges} />
      </Section>

      <Section title="Suggested Discovery Questions">
        <ul className="space-y-2">
          {report.suggested_discovery_questions.map((q, i) => (
            <li key={i} className="flex gap-2 text-sm text-gray-700">
              <span className="text-blue-500 font-semibold flex-shrink-0">{i + 1}.</span>
              <span>{q}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Suggested Outreach Strategy">
        <Prose text={report.suggested_outreach_strategy} />
      </Section>

      {report.unknowns.length > 0 && (
        <Section title="Unknowns">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 sm:p-4 space-y-2">
            <p className="text-xs text-amber-700 font-medium mb-2">
              The following information could not be verified or was not found:
            </p>
            <ul className="space-y-1">
              {report.unknowns.map((u, i) => (
                <li key={i} className="text-sm text-amber-800 flex gap-2">
                  <span className="flex-shrink-0">•</span>
                  <span>{u}</span>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      )}

      {report.sources.length > 0 && (
        <Section title="Sources">
          <ul className="space-y-1">
            {report.sources.map((s, i) => (
              <li key={i} className="flex gap-2 items-start text-sm">
                <span className="text-gray-400 flex-shrink-0 font-mono text-xs mt-0.5">[{i + 1}]</span>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 hover:underline break-all"
                >
                  {s.title || s.url}
                </a>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
