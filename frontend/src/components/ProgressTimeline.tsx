import type { SSEEvent } from '../api/types';
import type { RunState } from '../hooks/useRunSession';

interface Props {
  events: SSEEvent[];
  runState: RunState;
  error: string | null;
}

const NODE_LABELS: Record<string, string> = {
  planner: 'Planner',
  researcher: 'Researcher',
  analyst: 'Analyst',
  quality_check: 'Quality Check',
  report_generator: 'Report Generator',
  complete: 'Complete',
  error: 'Error',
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
    // Collapse back-to-back duplicates for the same node (LangGraph emits wrapper +
    // inner events for each invocation). Revision-loop re-runs are NOT consecutive
    // (analyst/quality_check appear between them) so they still get their own step.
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

  // Update statuses based on done events; also collapse back-to-back duplicates.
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

function stepIcon(status: string) {
  if (status === 'done') {
    return (
      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
        <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
        </svg>
      </div>
    );
  }
  if (status === 'failed') {
    return (
      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-red-500 flex items-center justify-center flex-shrink-0">
        <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </div>
    );
  }
  if (status === 'running') {
    return (
      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0">
        <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      </div>
    );
  }
  return (
    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
      <div className="w-2 h-2 rounded-full bg-gray-400" />
    </div>
  );
}

function PipelinePreview({ activeNode }: { activeNode: string | null }) {
  return (
    <div className="flex items-center gap-1 mb-4 flex-wrap">
      {PIPELINE.map((node, i) => {
        const isActive = node === activeNode;
        return (
          <div key={node} className="flex items-center gap-1">
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                isActive
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-gray-100 text-gray-500'
              }`}
            >
              {NODE_LABELS[node]}
            </span>
            {i < PIPELINE.length - 1 && (
              <svg className="w-3 h-3 text-gray-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
  const lastRunning = steps.filter((s) => s.status === 'running').slice(-1)[0];
  const activeNode = lastRunning?.node ?? null;

  const isDone = events.some((e) => e.node === 'complete' && e.status === 'complete');

  if (runState === 'idle' && steps.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
          Workflow Progress
        </h2>
        <PipelinePreview activeNode={null} />
        <p className="text-sm text-gray-400">Run the workflow to see live progress.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
          Workflow Progress
        </h2>
        {runState === 'streaming' && (
          <span className="text-xs text-blue-600 font-medium animate-pulse">Live</span>
        )}
        {isDone && (
          <span className="text-xs text-green-600 font-medium">Complete</span>
        )}
      </div>

      <PipelinePreview activeNode={activeNode} />

      <div className="space-y-2">
        {steps.map((step, i) => (
          <div key={i} className="flex items-start gap-2 sm:gap-3">
            {stepIcon(step.status)}
            <div className="flex-1 min-w-0 pt-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-gray-800">
                  {NODE_LABELS[step.node] ?? step.node}
                </span>
                {step.revision && (
                  <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-medium">
                    Revision {step.revision}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-0.5 truncate">{step.message}</p>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}
    </div>
  );
}
