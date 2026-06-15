import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

const OBJECTIVE_HINTS = [
  'Evaluate as a potential acquisition target',
  'Prepare for a partnership call',
  'Assess as a vendor / supplier',
  'Research before a sales meeting',
  'Competitive intelligence — benchmark against us',
];

export function SessionCreate() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    company_name: '',
    website: '',
    objective: '',
  });

  const [errors, setErrors] = useState<Partial<typeof form>>({});

  const mutation = useMutation({
    mutationFn: api.createSession,
    onSuccess: (session) => {
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      navigate(`/sessions/${session.id}`);
    },
  });

  const validate = () => {
    const e: Partial<typeof form> = {};
    if (!form.company_name.trim()) e.company_name = 'Company name is required';
    if (!form.website.trim()) e.website = 'Website is required';
    if (!form.objective.trim()) e.objective = 'Objective is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    mutation.mutate({
      company_name: form.company_name.trim(),
      website: form.website.trim(),
      objective: form.objective.trim(),
    });
  };

  const set = (field: keyof typeof form) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">New Research Session</h1>
        <p className="text-sm text-gray-500 mt-1">
          Enter a company and objective — the AI will run a multi-step research workflow and deliver
          a structured briefing.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Company Name
          </label>
          <input
            type="text"
            value={form.company_name}
            onChange={set('company_name')}
            placeholder="e.g. Stripe"
            className={`w-full text-sm border rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
              errors.company_name ? 'border-red-400 bg-red-50' : 'border-gray-200'
            }`}
          />
          {errors.company_name && (
            <p className="text-xs text-red-500 mt-1">{errors.company_name}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Website
          </label>
          <input
            type="text"
            value={form.website}
            onChange={set('website')}
            placeholder="e.g. https://stripe.com"
            className={`w-full text-sm border rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
              errors.website ? 'border-red-400 bg-red-50' : 'border-gray-200'
            }`}
          />
          {errors.website && (
            <p className="text-xs text-red-500 mt-1">{errors.website}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Research Objective
            <span className="ml-1 text-xs font-normal text-gray-400">
              (shapes the entire analysis)
            </span>
          </label>
          <textarea
            value={form.objective}
            onChange={set('objective')}
            rows={3}
            placeholder="Describe what you want to learn and why…"
            className={`w-full text-sm border rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none ${
              errors.objective ? 'border-red-400 bg-red-50' : 'border-gray-200'
            }`}
          />
          {errors.objective && (
            <p className="text-xs text-red-500 mt-1">{errors.objective}</p>
          )}

          <div className="mt-2">
            <p className="text-xs text-gray-400 mb-1.5">Example objectives:</p>
            <div className="flex flex-wrap gap-1.5">
              {OBJECTIVE_HINTS.map((hint) => (
                <button
                  key={hint}
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, objective: hint }));
                    if (errors.objective) setErrors((prev) => ({ ...prev, objective: undefined }));
                  }}
                  className="text-xs px-2.5 py-1 bg-gray-100 hover:bg-blue-50 hover:text-blue-700 text-gray-600 rounded-full transition-colors"
                >
                  {hint}
                </button>
              ))}
            </div>
          </div>
        </div>

        {mutation.isError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-700">{mutation.error?.message}</p>
          </div>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="w-full bg-blue-600 text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {mutation.isPending ? 'Creating session…' : 'Start Research'}
          </button>
        </div>
      </form>
    </div>
  );
}
