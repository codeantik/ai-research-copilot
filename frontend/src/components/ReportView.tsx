import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BuildingIcon, PackageIcon, UsersIcon, TrendingUpIcon,
  AlertTriangleIcon, MessageCircleIcon, SendIcon,
  HelpCircleIcon, ExternalLinkIcon, ChevronDownIcon,
} from 'lucide-react';
import type { ReportSchema, SourceItem } from '../api/types';
import { cn } from '../lib/utils';

interface Props {
  report: ReportSchema;
}

interface SectionMeta {
  icon: React.ReactNode;
  title: string;
  variant?: 'default' | 'action' | 'warning';
}

const SECTION_META: SectionMeta & { key: string } extends never ? never : Record<string, SectionMeta> = {
  company_overview:              { icon: <BuildingIcon className="w-4 h-4" />,       title: 'Company Overview' },
  products_and_services:         { icon: <PackageIcon className="w-4 h-4" />,        title: 'Products & Services' },
  target_customers:              { icon: <UsersIcon className="w-4 h-4" />,          title: 'Target Customers' },
  business_signals:              { icon: <TrendingUpIcon className="w-4 h-4" />,     title: 'Business Signals' },
  risks_and_challenges:          { icon: <AlertTriangleIcon className="w-4 h-4" />,  title: 'Risks & Challenges', variant: 'warning' },
  suggested_discovery_questions: { icon: <MessageCircleIcon className="w-4 h-4" />, title: 'Discovery Questions', variant: 'action' },
  suggested_outreach_strategy:   { icon: <SendIcon className="w-4 h-4" />,          title: 'Outreach Strategy', variant: 'action' },
};

// ── Confidence badge ──────────────────────────────────────────────────────────

function ConfidenceBadge({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color =
    score >= 0.7 ? 'bg-success/20 text-success border-success/20' :
    score >= 0.4 ? 'bg-warning/20 text-warning border-warning/20' :
                   'bg-danger/20 text-danger border-danger/20';
  const label = score >= 0.7 ? 'High' : score >= 0.4 ? 'Medium' : 'Low';

  return (
    <span className={cn('ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded border', color)}>
      {label} {pct}%
    </span>
  );
}

// ── Citation-aware prose renderer ─────────────────────────────────────────────

function CitedProse({ text, sources }: { text: string; sources: SourceItem[] }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <p className="text-sm text-text-primary leading-relaxed whitespace-pre-wrap">
      {parts.map((part, i) => {
        const match = part.match(/^\[(\d+)\]$/);
        if (match) {
          const idx = parseInt(match[1], 10) - 1;
          const src = sources[idx];
          if (src) {
            return (
              <a
                key={i}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                title={src.title || src.url}
                className="inline-block align-super text-[10px] font-mono text-accent/80 hover:text-accent transition-colors mx-0.5 leading-none"
              >
                [{match[1]}]
              </a>
            );
          }
        }
        return part;
      })}
    </p>
  );
}

// ── Section header with optional confidence ───────────────────────────────────

function SectionHeader({
  meta, collapsed, onToggle, confidence,
}: {
  meta: SectionMeta; collapsed: boolean; onToggle: () => void; confidence?: number;
}) {
  const accent =
    meta.variant === 'action'  ? 'text-accent border-accent/20 bg-accent/5' :
    meta.variant === 'warning' ? 'text-warning border-warning/20 bg-warning/5' :
    'text-text-muted border-border-subtle bg-transparent';

  return (
    <button
      onClick={onToggle}
      className={cn(
        'w-full flex items-center justify-between gap-3 px-4 py-3 rounded-lg border transition-colors group',
        accent,
        'hover:border-opacity-40',
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="flex-shrink-0 opacity-70">{meta.icon}</span>
        <span className="text-sm font-semibold tracking-tight">{meta.title}</span>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {confidence !== undefined && <ConfidenceBadge score={confidence} />}
        <motion.span
          animate={{ rotate: collapsed ? 0 : 180 }}
          transition={{ duration: 0.2 }}
          className="opacity-40 group-hover:opacity-70"
        >
          <ChevronDownIcon className="w-4 h-4" />
        </motion.span>
      </div>
    </button>
  );
}

function CollapsibleSection({
  sectionKey,
  confidence,
  children,
  defaultOpen = true,
}: {
  sectionKey: string;
  confidence?: number;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(!defaultOpen);
  const meta = SECTION_META[sectionKey] ?? { icon: null, title: sectionKey };

  return (
    <div className="border-b border-border-subtle last:border-0 pb-4 last:pb-0">
      <SectionHeader
        meta={meta}
        collapsed={collapsed}
        onToggle={() => setCollapsed((v) => !v)}
        confidence={confidence}
      />
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="pt-3 px-1">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ReportView({ report }: Props) {
  const conf = report.section_confidence;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="bg-bg-surface border border-accent/20 rounded-xl overflow-hidden"
    >
      {/* Report header */}
      <div
        className="px-5 py-4 border-b border-accent/15 flex items-center justify-between"
        style={{ background: 'linear-gradient(135deg, rgb(167 139 250 / 0.07) 0%, transparent 70%)' }}
      >
        <h2 className="text-xs font-semibold text-accent uppercase tracking-widest">Research Report</h2>
        {conf && (
          <span className="text-[10px] text-text-dim">
            confidence scored
          </span>
        )}
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        <CollapsibleSection sectionKey="company_overview" confidence={conf?.company_overview}>
          <CitedProse text={report.company_overview} sources={report.sources} />
        </CollapsibleSection>

        <CollapsibleSection sectionKey="products_and_services" confidence={conf?.products_and_services}>
          <CitedProse text={report.products_and_services} sources={report.sources} />
        </CollapsibleSection>

        <CollapsibleSection sectionKey="target_customers" confidence={conf?.target_customers}>
          <CitedProse text={report.target_customers} sources={report.sources} />
        </CollapsibleSection>

        <CollapsibleSection sectionKey="business_signals" confidence={conf?.business_signals}>
          <CitedProse text={report.business_signals} sources={report.sources} />
        </CollapsibleSection>

        <CollapsibleSection sectionKey="risks_and_challenges" confidence={conf?.risks_and_challenges}>
          <CitedProse text={report.risks_and_challenges} sources={report.sources} />
        </CollapsibleSection>

        {/* Discovery questions — card treatment */}
        <CollapsibleSection sectionKey="suggested_discovery_questions">
          <div className="space-y-2">
            {report.suggested_discovery_questions.map((q, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04, duration: 0.2 }}
                className="flex gap-3 p-3 rounded-lg bg-raised border border-border-subtle"
              >
                <span className="text-xs font-mono text-accent font-semibold mt-0.5 flex-shrink-0 w-4">
                  {i + 1}.
                </span>
                <span className="text-sm text-text-primary leading-relaxed">{q}</span>
              </motion.div>
            ))}
          </div>
        </CollapsibleSection>

        {/* Outreach strategy — elevated action box */}
        <CollapsibleSection sectionKey="suggested_outreach_strategy">
          <div className="p-4 rounded-lg bg-accent/5 border border-accent/15">
            <CitedProse text={report.suggested_outreach_strategy} sources={report.sources} />
          </div>
        </CollapsibleSection>

        {/* Unknowns */}
        {report.unknowns.length > 0 && (
          <div className="border-b border-border-subtle last:border-0 pb-4 last:pb-0">
            <div className="flex items-center gap-2.5 mb-3 px-4 py-3 rounded-lg border border-warning/20 bg-warning/5">
              <HelpCircleIcon className="w-4 h-4 text-warning opacity-70 flex-shrink-0" />
              <span className="text-sm font-semibold text-warning">Unknowns</span>
            </div>
            <ul className="space-y-1.5 px-1">
              {report.unknowns.map((u, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-text-muted">
                  <span className="text-warning/60 flex-shrink-0 mt-0.5">•</span>
                  <span>{u}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Sources — compact chips */}
        {report.sources.length > 0 && (
          <div className="pt-2">
            <p className="text-[10px] font-semibold text-text-dim uppercase tracking-widest mb-3">Sources</p>
            <div className="flex flex-col gap-1">
              {report.sources.map((s, i) => (
                <a
                  key={i}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-2 px-3 py-2 rounded-lg border border-border-subtle hover:border-border hover:bg-raised transition-colors"
                >
                  <span className="font-mono text-[10px] text-text-dim w-5 flex-shrink-0">[{i + 1}]</span>
                  <span className="text-xs text-text-muted group-hover:text-accent transition-colors truncate flex-1">
                    {s.title || s.url}
                  </span>
                  <ExternalLinkIcon className="w-3 h-3 text-text-dim group-hover:text-accent transition-colors flex-shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
