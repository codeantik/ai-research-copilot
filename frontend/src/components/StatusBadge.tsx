import { cn } from '../lib/utils';

const CONFIG: Record<string, { label: string; dot: string; text: string }> = {
  pending:  { label: 'Not started', dot: 'border border-text-dim',      text: 'text-text-dim' },
  running:  { label: 'Running',     dot: 'bg-warning animate-pulse',    text: 'text-warning' },
  complete: { label: 'Complete',    dot: 'bg-success',                  text: 'text-text-muted' },
  failed:   { label: 'Failed',      dot: 'bg-danger',                   text: 'text-danger' },
};

export function StatusBadge({ status }: { status: string }) {
  const cfg = CONFIG[status] ?? { label: status, dot: 'bg-text-dim', text: 'text-text-dim' };
  return (
    <span className={cn('inline-flex flex-shrink-0 items-center gap-1.5 text-xs', cfg.text)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
      {cfg.label}
    </span>
  );
}
