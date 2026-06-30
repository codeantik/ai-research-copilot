import { motion, AnimatePresence } from 'framer-motion';
import { CheckIcon, XIcon, BrainIcon, SearchIcon, BarChartIcon, ShieldCheckIcon, FileTextIcon } from 'lucide-react';
import type { SSEEvent } from '../api/types';
import type { RunState } from '../hooks/useRunSession';
import { cn } from '../lib/utils';

interface Props {
  events: SSEEvent[];
  runState: RunState;
  error: string | null;
}

const NODE_META: Record<string, { label: string; icon: React.ReactNode; description: string }> = {
  planner:          { label: 'Planner',         icon: <BrainIcon className="w-3.5 h-3.5" />,       description: 'Building a research plan' },
  researcher:       { label: 'Researcher',      icon: <SearchIcon className="w-3.5 h-3.5" />,      description: 'Gathering sources and data' },
  analyst:          { label: 'Analyst',         icon: <BarChartIcon className="w-3.5 h-3.5" />,    description: 'Synthesizing findings' },
  quality_check:    { label: 'Quality Check',   icon: <ShieldCheckIcon className="w-3.5 h-3.5" />, description: 'Validating completeness' },
  report_generator: { label: 'Report Generator',icon: <FileTextIcon className="w-3.5 h-3.5" />,   description: 'Writing the final report' },
};

const PIPELINE = ['planner', 'researcher', 'analyst', 'quality_check', 'report_generator'];

interface NodeStep {
  node: string;
  status: string;
  message: string;
  revision?: number;
}

function buildSteps(events: SSEEvent[]): NodeStep[] {
  const steps: NodeStep[] = [];
  let researcherCount = 0;
  let prevRunningNode: string | null = null;

  for (const evt of events) {
    if (evt.node === 'complete' || evt.node === 'error') continue;
    if (evt.status !== 'running') continue;
    if (evt.node === prevRunningNode) continue;
    prevRunningNode = evt.node;

    const isResearcher = evt.node === 'researcher';
    if (isResearcher) researcherCount++;

    steps.push({
      node: evt.node,
      status: 'running',
      message: evt.message,
      revision: isResearcher && researcherCount > 1 ? researcherCount : undefined,
    });
  }

  let prevDoneNode: string | null = null;
  for (const evt of events) {
    if (evt.status !== 'done' && evt.status !== 'failed') continue;
    if (evt.node === prevDoneNode) continue;
    prevDoneNode = evt.node;
    for (let i = steps.length - 1; i >= 0; i--) {
      const s = steps[i];
      if (s.node === evt.node && s.status === 'running') {
        steps[i] = { ...s, status: evt.status, message: evt.message };
        break;
      }
    }
  }

  return steps;
}

function StepIcon({ status, node }: { status: string; node: string }) {
  const meta = NODE_META[node];

  if (status === 'done') {
    return (
      <div className="w-8 h-8 rounded-full bg-success/15 border border-success/40 flex items-center justify-center flex-shrink-0">
        <CheckIcon className="w-3.5 h-3.5 text-success" strokeWidth={2.5} />
      </div>
    );
  }
  if (status === 'failed') {
    return (
      <div className="w-8 h-8 rounded-full bg-danger/15 border border-danger/40 flex items-center justify-center flex-shrink-0">
        <XIcon className="w-3.5 h-3.5 text-danger" strokeWidth={2.5} />
      </div>
    );
  }
  if (status === 'running') {
    return (
      <div className="relative w-8 h-8 flex-shrink-0">
        {/* Pulsing glow ring */}
        <motion.div
          className="absolute inset-0 rounded-full bg-accent/20"
          animate={{ scale: [1, 1.35, 1], opacity: [0.6, 0, 0.6] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="relative w-8 h-8 rounded-full bg-accent/10 border border-accent/50 flex items-center justify-center text-accent">
          {meta?.icon ?? <span className="w-2 h-2 rounded-full bg-accent" />}
        </div>
      </div>
    );
  }
  return null;
}

function IdlePreview() {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {PIPELINE.map((node, i) => {
        const meta = NODE_META[node];
        return (
          <div key={node} className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-text-dim text-xs">
              <span className="text-text-dim/50">{meta?.icon}</span>
              <span>{meta?.label}</span>
            </div>
            {i < PIPELINE.length - 1 && (
              <svg className="w-3 h-3 text-border flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ProgressTimeline({ events, runState, error }: Props) {
  const steps = buildSteps(events);
  const isDone = events.some((e) => e.node === 'complete' && e.status === 'complete');
  const isStreaming = runState === 'streaming';

  return (
    <div className="bg-bg-surface border border-accent/20 rounded-xl overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 pt-4 pb-4 border-b border-accent/10 mb-5"
        style={{ background: 'linear-gradient(135deg, rgb(167 139 250 / 0.06) 0%, transparent 70%)' }}
      >
        <h2 className="text-xs font-semibold text-accent uppercase tracking-widest">Workflow</h2>
        <AnimatePresence mode="wait">
          {isStreaming && (
            <motion.div
              key="live"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1.5 text-xs text-accent font-medium"
            >
              <motion.span
                className="w-1.5 h-1.5 rounded-full bg-accent"
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ duration: 1.2, repeat: Infinity }}
              />
              Live
            </motion.div>
          )}
          {isDone && (
            <motion.div
              key="done"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-1.5 text-xs text-success font-medium"
            >
              <CheckIcon className="w-3 h-3" strokeWidth={2.5} />
              Complete
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Idle: just show the pipeline preview */}
      {runState === 'idle' && steps.length === 0 && (
        <div className="px-5 pb-5">
          <IdlePreview />
          <p className="text-xs text-text-dim mt-4">Click Run to start the research workflow.</p>
        </div>
      )}

      {/* Active / done steps */}
      {steps.length > 0 && (
        <div className="space-y-1 px-5 pb-5">
          <AnimatePresence initial={false}>
            {steps.map((step, i) => (
              <motion.div
                key={`${step.node}-${i}`}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="flex items-start gap-3"
              >
                {/* Connector column */}
                <div className="flex flex-col items-center">
                  <StepIcon status={step.status} node={step.node} />
                  {i < steps.length - 1 && (
                    <motion.div
                      className={cn(
                        'w-px flex-1 mt-1 mb-1 min-h-[20px]',
                        step.status === 'done' ? 'bg-success/30' : 'bg-border',
                      )}
                      initial={{ scaleY: 0, originY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 0.25, delay: 0.1 }}
                    />
                  )}
                </div>

                {/* Content */}
                <div className={cn('flex-1 min-w-0', i < steps.length - 1 ? 'pb-4' : 'pb-1')}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={cn(
                      'text-sm font-medium',
                      step.status === 'done' ? 'text-text-primary' :
                      step.status === 'running' ? 'text-accent' :
                      step.status === 'failed' ? 'text-danger' : 'text-text-muted',
                    )}>
                      {NODE_META[step.node]?.label ?? step.node}
                    </span>
                    {step.revision && (
                      <span className="text-[10px] bg-warning/10 text-warning border border-warning/25 px-1.5 py-0.5 rounded font-medium">
                        Revision {step.revision}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-dim mt-0.5 truncate">{step.message}</p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden px-5 pb-5"
          >
            <div className="mt-4 p-3 bg-danger/10 border border-danger/30 rounded-lg">
              <p className="text-sm text-danger">{error}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
