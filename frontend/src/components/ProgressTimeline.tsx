import { CheckIcon, Loader2Icon, XIcon } from 'lucide-react';
import type { SSEEvent } from '../api/types';
import type { RunState } from '../hooks/useRunSession';
import { cn } from '../lib/utils';

interface Props {
  events: SSEEvent[];
  runState: RunState;
  error: string | null;
}

const LABELS: Record<string, string> = {
  planner: 'Plan the research',
  researcher: 'Gather sources',
  analyst: 'Analyse findings',
  quality_check: 'Check quality',
  report_generator: 'Write the briefing',
};

interface NodeStep {
  node: string;
  status: string;
  message: string;
  revision?: number;
}

function buildSteps(events: SSEEvent[], runState: RunState): NodeStep[] {
  const steps: NodeStep[] = [];
  let researcherCount = 0;

  for (const evt of events) {
    if (evt.node === 'complete' || evt.node === 'error') continue;

    // Nodes run one at a time, so a finish event always belongs to the last step
    if (evt.status !== 'running') {
      const last = steps[steps.length - 1];
      if (last?.node === evt.node) {
        last.status = evt.status;
        last.message = evt.message;
      }
      continue;
    }

    const isResearcher = evt.node === 'researcher';
    if (isResearcher) researcherCount++;

    steps.push({
      node: evt.node,
      status: 'running',
      message: evt.message,
      revision: isResearcher && researcherCount > 1 ? researcherCount : undefined,
    });
  }

  // The run is over, so a step still running is the one that failed
  const last = steps[steps.length - 1];
  if (runState === 'error' && last?.status === 'running') last.status = 'failed';

  return steps;
}

function StepIcon({ status }: { status: string }) {
  if (status === 'done') return <CheckIcon className="h-4 w-4 text-success" aria-label="Done" />;
  if (status === 'failed') return <XIcon className="h-4 w-4 text-danger" aria-label="Failed" />;
  return <Loader2Icon className="h-4 w-4 animate-spin text-warning" aria-label="Running" />;
}

export function ProgressTimeline({ events, runState, error }: Props) {
  const steps = buildSteps(events, runState);

  if (runState === 'idle') {
    return (
      <ol className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-text-muted">
        {Object.values(LABELS).map((label, i) => (
          <li key={label}><span className="mr-1.5 tabular-nums text-text-dim">{i + 1}</span>{label}</li>
        ))}
      </ol>
    );
  }

  return (
    // Folds away once the briefing is ready
    <details open={runState !== 'done'} className="border-y border-border py-4">
      <summary className="text-sm font-medium" role="status">
        {runState === 'streaming' ? 'Researching…' : runState === 'done' ? 'Research finished. Show steps' : 'Research stopped'}
      </summary>
      <ol className="space-y-2.5 pt-4">
        {steps.map((step, i) => (
          <li key={i} className="flex items-start gap-3 text-sm">
            <span className="mt-0.5 flex-shrink-0"><StepIcon status={step.status} /></span>
            <span className="min-w-0">
              <span className={cn('font-medium', step.status === 'failed' && 'text-danger')}>
                {LABELS[step.node] ?? step.node}
              </span>
              {step.revision && <span className="text-warning"> (pass {step.revision})</span>}
              {step.status === 'done' && step.message !== `${step.node} completed` && <span className="block text-text-dim">{step.message}</span>}
            </span>
          </li>
        ))}
      </ol>
      {error && <p className="notice mt-4 border-danger text-danger" role="alert">{error}</p>}
    </details>
  );
}
