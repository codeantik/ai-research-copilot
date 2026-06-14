interface Props {
  status: string;
  size?: 'sm' | 'md';
}

const CONFIG: Record<string, { label: string; classes: string }> = {
  pending: { label: 'Pending', classes: 'bg-gray-100 text-gray-600' },
  running: { label: 'Running', classes: 'bg-blue-100 text-blue-700 animate-pulse' },
  complete: { label: 'Complete', classes: 'bg-green-100 text-green-700' },
  failed: { label: 'Failed', classes: 'bg-red-100 text-red-700' },
};

export function StatusBadge({ status, size = 'sm' }: Props) {
  const cfg = CONFIG[status] ?? { label: status, classes: 'bg-gray-100 text-gray-600' };
  const sizeClass = size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-2.5 py-1';
  return (
    <span className={`inline-flex items-center rounded-full font-medium ${sizeClass} ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}
