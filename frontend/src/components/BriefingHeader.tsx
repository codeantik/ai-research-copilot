import type { SessionDetail } from '../api/types';

type Props = Pick<SessionDetail, 'company_name' | 'website' | 'objective' | 'report'> & {
  status?: React.ReactNode;
};

/** Leads with the answer. Without a verdict (no report yet, or an old one) the company name leads. */
export function BriefingHeader({ company_name, website, objective, report, status }: Props) {
  const verdict = report?.verdict;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-dim">
        {verdict && <span className="font-medium text-text-primary">{company_name}</span>}
        <span className="min-w-0 break-all">{website}</span>
        {status}
      </div>
      <h1 className="mt-3 max-w-[24ch] break-words text-4xl font-medium leading-[1.08] tracking-tight sm:text-5xl">
        {verdict || company_name}
      </h1>
      <p className="mt-4 max-w-[60ch] font-serif text-xl italic leading-snug text-text-muted">{objective}</p>
    </>
  );
}
