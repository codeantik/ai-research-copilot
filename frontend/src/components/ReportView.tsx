import { ChevronDownIcon } from 'lucide-react';
import type { ReportSchema, SourceItem } from '../api/types';
import { cn } from '../lib/utils';

const EVIDENCE_SECTIONS = [
  ['company_overview', 'Company overview'],
  ['products_and_services', 'Products and services'],
  ['target_customers', 'Target customers'],
  ['business_signals', 'Business signals'],
  ['risks_and_challenges', 'Risks and challenges'],
] as const;

function Confidence({ score }: { score: number }) {
  const [label, color] =
    score >= 0.7 ? ['High', 'text-success'] :
    score >= 0.4 ? ['Medium', 'text-warning'] :
                   ['Low', 'text-danger'];
  return (
    <span className={cn('whitespace-nowrap font-sans text-xs tabular-nums', color)}>
      {label} confidence, {Math.round(score * 100)}%
    </span>
  );
}

function Cited({ text, sources }: { text: string; sources: SourceItem[] }) {
  return (
    <>
      {text.split(/(\[\d+\])/g).map((part, i) => {
        const n = part.match(/^\[(\d+)\]$/)?.[1];
        const src = n && sources[Number(n) - 1];
        if (!src) return part;
        return (
          <a
            key={i}
            href={src.url}
            target="_blank"
            rel="noopener noreferrer"
            title={src.title || src.url}
            className="mx-px align-super font-sans text-[0.65rem] font-medium leading-none text-accent hover:underline"
          >
            [{n}]
          </a>
        );
      })}
    </>
  );
}

function CitedProse(props: { text: string; sources: SourceItem[] }) {
  return <p className="prose-report"><Cited {...props} /></p>;
}

/** The case behind the verdict, before the detailed evidence */
function Summary({ report }: { report: ReportSchema }) {
  const columns = [
    { title: 'For', color: 'text-accent', items: report.points_for },
    { title: 'Against', color: 'text-danger', items: report.points_against },
    { title: 'Still unknown', color: 'text-warning', items: report.unknowns },
  ].filter((c) => c.items?.length);

  return (
    <div className="mb-12 grid gap-8 border-t-2 border-text-primary pt-6 sm:grid-flow-col sm:auto-cols-fr sm:gap-10">
      {columns.map(({ title, color, items }) => (
        <section key={title} className="min-w-0">
          <h2 className={cn('font-sans text-sm font-semibold', color)}>{title}</h2>
          <ul className="mt-2.5 space-y-3 font-serif text-lg leading-snug">
            {items!.map((item, i) => (
              <li key={i} className="break-words"><Cited text={item} sources={report.sources} /></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Section({ id, title, confidence, children }: {
  id: string; title: string; confidence?: number; children: React.ReactNode;
}) {
  return (
    <details id={id} open className="group scroll-mt-20 border-t border-border py-6 md:scroll-mt-6">
      <summary className="flex items-baseline gap-3">
        <div className="flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-3">
          <h2 className="text-2xl font-medium leading-tight">{title}</h2>
          {confidence !== undefined && <Confidence score={confidence} />}
        </div>
        <ChevronDownIcon className="h-4 w-4 flex-shrink-0 self-center text-text-dim transition-transform group-open:rotate-180" />
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

export function ReportView({ report }: { report: ReportSchema }) {
  // With a verdict, the unknowns are part of the summary at the top
  const showUnknowns = !report.verdict && report.unknowns.length > 0;
  const contents = [
    ...EVIDENCE_SECTIONS,
    ['suggested_discovery_questions', 'Questions to ask'],
    ['suggested_outreach_strategy', 'How to approach them'],
    ...(showUnknowns ? [['unknowns', 'What we couldn’t confirm']] : []),
    ...(report.sources.length ? [['sources', 'Sources']] : []),
  ];
  const title = Object.fromEntries(contents);

  return (
    <>
    {report.verdict && <Summary report={report} />}
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_11rem] lg:gap-12">
      <article className="min-w-0 border-b border-border">
        {EVIDENCE_SECTIONS.map(([key, label]) => (
          <Section key={key} id={key} title={label} confidence={report.section_confidence?.[key]}>
            <CitedProse text={report[key]} sources={report.sources} />
          </Section>
        ))}

        <Section id="suggested_discovery_questions" title={title.suggested_discovery_questions}>
          <ol className="max-w-[68ch] list-decimal space-y-2.5 pl-6 font-serif text-[1.0625rem] leading-normal marker:text-text-dim">
            {report.suggested_discovery_questions.map((q, i) => <li key={i} className="pl-1">{q}</li>)}
          </ol>
        </Section>

        <Section id="suggested_outreach_strategy" title={title.suggested_outreach_strategy}>
          <CitedProse text={report.suggested_outreach_strategy} sources={report.sources} />
        </Section>

        {showUnknowns && (
          <Section id="unknowns" title={title.unknowns}>
            <ul className="max-w-[68ch] list-disc space-y-1.5 pl-6 font-serif text-[1.0625rem] leading-normal marker:text-warning">
              {report.unknowns.map((u, i) => <li key={i} className="pl-1">{u}</li>)}
            </ul>
          </Section>
        )}

        {report.sources.length > 0 && (
          <Section id="sources" title={title.sources}>
            <ol className="space-y-2 text-sm">
              {report.sources.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="w-6 flex-shrink-0 text-right tabular-nums text-text-dim">{i + 1}</span>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="link min-w-0 break-words">
                    {s.title || s.url}
                  </a>
                </li>
              ))}
            </ol>
          </Section>
        )}
      </article>

      <nav aria-label="Report contents" className="hidden lg:block">
        <ul className="sticky top-8 space-y-2 border-t border-border pt-6 text-sm">
          {contents.map(([key, label]) => (
            <li key={key}>
              <a href={`#${key}`} className="text-text-muted hover:text-accent">{label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
    </>
  );
}
