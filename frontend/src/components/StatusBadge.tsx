import { cn } from '../lib/utils';

interface Props {
  status: string;
  size?: 'sm' | 'md';
}

const CONFIG: Record<string, { label: string; dot: string; classes: string }> = {
  pending: {
    label: 'Pending',
    dot: 'bg-text-dim',
    classes: 'text-text-dim border-border',
  },
  running: {
    label: 'Running',
    dot: 'bg-accent animate-pulse',
    classes: 'text-accent border-accent/30',
  },
  complete: {
    label: 'Complete',
    dot: 'bg-success',
    classes: 'text-success border-success/30',
  },
  failed: {
    label: 'Failed',
    dot: 'bg-danger',
    classes: 'text-danger border-danger/30',
  },
};

export function StatusBadge({ status, size = 'sm' }: Props) {
  const cfg = CONFIG[status] ?? { label: status, dot: 'bg-text-dim', classes: 'text-text-dim border-border' };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium',
        size === 'sm' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-0.5',
        cfg.classes,
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', cfg.dot)} />
      {cfg.label}
    </span>
  );
}
