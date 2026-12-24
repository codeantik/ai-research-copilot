import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';

interface Template {
  label: string;
  objective: string;
  persona: string;
}

const TEMPLATES: Template[] = [
  {
    label: 'Acquisition',
    objective: 'Evaluate as a potential acquisition target — assess valuation signals, technology moat, team strength, and integration risks',
    persona: 'M&A analyst',
  },
  {
    label: 'Competitor',
    objective: 'Competitive intelligence — benchmark their product, pricing, and go-to-market strategy against ours',
    persona: 'Product strategist',
  },
  {
    label: 'Partnership',
    objective: 'Evaluate as a technology or channel partner — assess integration fit, customer overlap, and strategic alignment',
    persona: 'Business development manager',
  },
  {
    label: 'Sales meeting',
    objective: 'Research before a sales meeting — understand their pain points, growth stage, and how our solution maps to their needs',
    persona: 'Account executive',
  },
  {
    label: 'Vendor',
    objective: 'Assess as a vendor or supplier — evaluate product quality, pricing, reliability, and support track record',
    persona: 'Procurement analyst',
  },
];

export function SessionCreate() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ company_name: '', website: '', objective: '', persona: '' });
  const [errors, setErrors] = useState<Partial<typeof form>>();

  const mutation = useMutation({
    mutationFn: api.createSession,
    onSuccess: (session) => {
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      navigate(`/sessions/${session.id}`);
    },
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    mutation.mutate({
      company_name: form.company_name.trim(),
      website:      form.website.trim(),
      objective:    form.objective.trim(),
      persona:      form.persona.trim() || undefined,
    });
  };

  const set = (field: keyof typeof form) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors?.[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  return (
    <div className="page max-w-3xl">
      <h1 className="text-4xl font-medium leading-[1.05] tracking-tight sm:text-5xl">Who are you looking into?</h1>
      <p className="mt-4 max-w-[52ch] text-text-muted">
        Name the company and the decision you're making. Signal reads the web, checks its own work
        and writes a briefing with sources you can open.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-10 space-y-7">
        <div className="grid gap-7 sm:grid-cols-2">
          <Field id="company_name" label="Company" error={errors?.company_name}>
            <input
              id="company_name"
              value={form.company_name}
              onChange={set('company_name')}
              placeholder="Stripe"
              aria-invalid={!!errors?.company_name}
              className={cn('field', errors?.company_name && 'border-danger')}
            />
          </Field>
          <Field id="website" label="Website" error={errors?.website}>
            <input
              id="website"
              inputMode="url"
              value={form.website}
              onChange={set('website')}
              placeholder="stripe.com"
              aria-invalid={!!errors?.website}
              className={cn('field', errors?.website && 'border-danger')}
            />
          </Field>
        </div>

        <Field id="objective" label="What are you deciding?" hint="This shapes the whole briefing." error={errors?.objective}>
          <textarea
            id="objective"
            value={form.objective}
            onChange={set('objective')}
            rows={4}
            placeholder="Prepare for a partnership call. Where do our customers overlap?"
            aria-invalid={!!errors?.objective}
            className={cn('field resize-y', errors?.objective && 'border-danger')}
          />
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5 pt-1 text-sm">
            <span className="text-text-dim">Start from:</span>
            {TEMPLATES.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => applyTemplate(t)}
                aria-pressed={form.objective === t.objective}
                className={cn('link py-0.5', form.objective === t.objective && 'font-medium decoration-accent')}
              >
                {t.label}
              </button>
            ))}
          </div>
        </Field>

        <Field id="persona" label="Your role (optional)" hint="Follow-up answers are framed for this role.">
          <input
            id="persona"
            value={form.persona}
            onChange={set('persona')}
            placeholder="Head of partnerships"
            className="field"
          />
        </Field>

        {mutation.isError && (
          <p className="notice border-danger text-danger" role="alert">{mutation.error.message}</p>
        )}

        <Button type="submit" size="lg" disabled={mutation.isPending}>
          {mutation.isPending ? 'Creating…' : 'Create briefing'}
        </Button>
      </form>
    </div>
  );
}

function Field({ id, label, hint, error, children }: {
  id: string; label: string; hint?: string; error?: string; children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      {hint && <p className="!mt-0.5 text-sm text-text-dim">{hint}</p>}
      {children}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
