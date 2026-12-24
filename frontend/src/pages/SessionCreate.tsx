import { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRightIcon, SparklesIcon } from 'lucide-react';
import { api } from '../api/client';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';

// Three.js background — code-split so it never blocks initial paint
const ThreeBackground = lazy(() =>
  import('../components/ThreeBackground').then((m) => ({ default: m.ThreeBackground }))
);

interface Template {
  label: string;
  objective: string;
  persona: string;
}

const TEMPLATES: Template[] = [
  {
    label: 'M&A Due Diligence',
    objective: 'Evaluate as a potential acquisition target — assess valuation signals, technology moat, team strength, and integration risks',
    persona: 'M&A analyst',
  },
  {
    label: 'Competitive Intel',
    objective: 'Competitive intelligence — benchmark their product, pricing, and go-to-market strategy against ours',
    persona: 'Product strategist',
  },
  {
    label: 'Partnership Eval',
    objective: 'Evaluate as a technology or channel partner — assess integration fit, customer overlap, and strategic alignment',
    persona: 'Business development manager',
  },
  {
    label: 'Sales Prep',
    objective: 'Research before a sales meeting — understand their pain points, growth stage, and how our solution maps to their needs',
    persona: 'Account executive',
  },
  {
    label: 'Vendor Assessment',
    objective: 'Assess as a vendor or supplier — evaluate product quality, pricing, reliability, and support track record',
    persona: 'Procurement analyst',
  },
];

// Stagger container — each child staggers in
const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' as const } },
};

export function SessionCreate() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activated, setActivated] = useState(false);
  const [form, setForm] = useState({ company_name: '', website: '', objective: '', persona: '' });
  const [errors, setErrors] = useState<Partial<typeof form>>();

  const mutation = useMutation({
    mutationFn: api.createSession,
    onSuccess: (session) => {
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      navigate(`/sessions/${session.id}`);
    },
    onError: () => setActivated(false), // re-enable the submit button
  });

  const validate = () => {
    const e: Partial<typeof form> = {};
    if (!form.company_name.trim()) e.company_name = 'Required';
    if (!form.website.trim())      e.website      = 'Required';
    if (!form.objective.trim())    e.objective    = 'Required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const applyTemplate = (t: Template) => {
    setForm((prev) => ({ ...prev, objective: t.objective, persona: t.persona }));
    setErrors((prev) => ({ ...prev, objective: undefined }));
  };

  const handleSubmit = (e: React.FormEvent | React.MouseEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setActivated(true);
    setTimeout(() => {
      mutation.mutate({
        company_name: form.company_name.trim(),
        website:      form.website.trim(),
        objective:    form.objective.trim(),
        persona:      form.persona.trim() || undefined,
      });
    }, 280);
  };

  const set = (field: keyof typeof form) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors?.[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-12 overflow-hidden">

      {/* ── 3D background ─────────────────────────────────────── */}
      <Suspense fallback={null}>
        <ThreeBackground activated={activated} />
      </Suspense>

      {/* ── Content ───────────────────────────────────────────── */}
      <motion.div
        className="relative z-20 w-full max-w-lg"
        variants={containerVariants}
        initial="hidden"
        animate="show"
      >
        {/* Badge */}
        <motion.div variants={itemVariants} className="flex justify-center mb-6">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-accent/30 bg-accent/10 text-accent text-xs font-medium tracking-wide">
            <SparklesIcon className="w-3 h-3" />
            AI-powered company research
          </span>
        </motion.div>

        {/* Heading */}
        <motion.div variants={itemVariants} className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.1]">
            <span
              style={{
                background: 'linear-gradient(135deg, #eeedfa 0%, #ddd6fe 50%, #c4b5fd 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Research any
            </span>
            <br />
            <span
              style={{
                background: 'linear-gradient(135deg, #c4b5fd 0%, #a78bfa 60%, #7c3aed 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              company, deeply.
            </span>
          </h1>
          <p className="text-sm text-text-muted mt-4 max-w-sm mx-auto leading-relaxed">
            Enter a company and objective — the AI runs a multi-step research workflow
            and delivers a structured briefing.
          </p>
        </motion.div>

        {/* Form card */}
        <motion.form
          variants={itemVariants}
          onSubmit={handleSubmit}
          className="bg-bg-surface/90 backdrop-blur-md border border-accent/20 rounded-xl p-6 shadow-raised space-y-5"
        >
          <Field label="Company Name" error={errors?.company_name}>
            <Input
              type="text"
              value={form.company_name}
              onChange={set('company_name')}
              placeholder="e.g. Stripe"
              hasError={!!errors?.company_name}
            />
          </Field>

          <Field label="Website" error={errors?.website}>
            <Input
              type="text"
              value={form.website}
              onChange={set('website')}
              placeholder="e.g. https://stripe.com"
              hasError={!!errors?.website}
            />
          </Field>

          <Field
            label="Research Objective"
            hint="shapes the entire analysis"
            error={errors?.objective}
          >
            <textarea
              value={form.objective}
              onChange={set('objective')}
              rows={3}
              placeholder="Describe what you want to learn and why…"
              className={cn(
                'w-full text-sm bg-raised border rounded-lg px-3 py-2.5 text-text-primary placeholder:text-text-dim',
                'focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent/50 resize-none transition-colors',
                errors?.objective ? 'border-danger/50' : 'border-border hover:border-border-active',
              )}
            />

            <div className="mt-2.5">
              <p className="text-[10px] text-text-dim mb-2 uppercase tracking-widest font-medium">Templates</p>
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATES.map((t) => (
                  <motion.button
                    key={t.label}
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => applyTemplate(t)}
                    className={cn(
                      'text-[11px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer',
                      form.objective === t.objective
                        ? 'bg-accent/10 border-accent/40 text-accent'
                        : 'border-border text-text-muted hover:border-border-active hover:text-text-primary bg-raised',
                    )}
                  >
                    {t.label}
                  </motion.button>
                ))}
              </div>
            </div>
          </Field>

          <Field label="Your Role" hint="optional — personalises chat answers">
            <Input
              type="text"
              value={form.persona}
              onChange={set('persona')}
              placeholder="e.g. VP of Sales, M&A analyst, Product manager"
            />
          </Field>

          <AnimatePresence>
            {mutation.isError && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="p-3 bg-danger/10 border border-danger/30 rounded-lg">
                  <p className="text-sm text-danger">{mutation.error?.message}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="pt-1">
            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={mutation.isPending || activated}
            >
              {mutation.isPending || activated ? (
                <span className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Starting workflow…
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  Start Research
                  <ArrowRightIcon className="w-4 h-4" />
                </span>
              )}
            </Button>
          </div>
        </motion.form>
      </motion.div>
    </div>
  );
}

/* ── Small sub-components ─────────────────────────────────────────── */

function Field({
  label, hint, error, children,
}: {
  label: string; hint?: string; error?: string; children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="flex items-baseline gap-1.5 text-sm font-medium text-text-primary">
        {label}
        {hint && <span className="text-xs font-normal text-text-dim">— {hint}</span>}
      </label>
      {children}
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="text-xs text-danger"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

function Input({
  hasError, ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }) {
  return (
    <input
      {...props}
      className={cn(
        'w-full text-sm bg-raised border rounded-lg px-3 py-2.5 text-text-primary placeholder:text-text-dim',
        'focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent/50 transition-colors',
        hasError ? 'border-danger/50' : 'border-border hover:border-border-active',
      )}
    />
  );
}
