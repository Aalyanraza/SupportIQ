import { useState } from 'react';
import { apiPost, type Ticket } from '../lib/api';
import { Send, CheckCircle, AlertCircle } from 'lucide-react';

interface FormState {
  customer_name:  string;
  customer_email: string;
  subject:        string;
  body:           string;
}

interface FormErrors {
  customer_name?:  string;
  customer_email?: string;
  subject?:        string;
  body?:           string;
}

const EMPTY: FormState = { customer_name: '', customer_email: '', subject: '', body: '' };

function validate(f: FormState): FormErrors {
  const e: FormErrors = {};
  if (!f.customer_name.trim())          e.customer_name  = 'Name is required.';
  if (!f.customer_email.trim())         e.customer_email = 'Email is required.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.customer_email))
                                        e.customer_email = 'Must be a valid email address.';
  if (!f.subject.trim())                e.subject        = 'Subject is required.';
  if (f.body.trim().length < 20)        e.body           = 'Message must be at least 20 characters.';
  return e;
}

export default function SubmitTicket() {
  const [form, setForm]       = useState<FormState>(EMPTY);
  const [errors, setErrors]   = useState<FormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof FormState, boolean>>>({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<Ticket | null>(null);
  const [serverErr, setServerErr] = useState<string | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = e.target;
    const next = { ...form, [name]: value };
    setForm(next);
    if (touched[name as keyof FormState]) {
      setErrors(validate(next));
    }
  }

  function handleBlur(e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const name = e.target.name as keyof FormState;
    setTouched((t) => ({ ...t, [name]: true }));
    setErrors(validate(form));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ customer_name: true, customer_email: true, subject: true, body: true });
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    setServerErr(null);
    try {
      const ticket = await apiPost<Ticket>('/tickets', form);
      setSuccess(ticket);
      setForm(EMPTY);
      setTouched({});
      setErrors({});
    } catch (err) {
      setServerErr(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Submit a Ticket</h1>
        <p className="text-sm text-gray-500 mt-1">
          After submission, Gemini will automatically triage your ticket in the background.
        </p>
      </div>

      {/* Success banner */}
      {success && (
        <div className="mb-5 flex items-start gap-3 bg-green-50 border border-green-200 rounded-xl p-4">
          <CheckCircle size={18} className="text-green-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-green-800">Ticket submitted successfully!</p>
            <p className="text-xs text-green-600 mt-0.5">
              Ticket ID: <code className="bg-green-100 px-1 rounded">{success.id}</code>
              {' '}— AI triage is running in the background.
            </p>
          </div>
          <button
            onClick={() => setSuccess(null)}
            className="ml-auto text-green-500 hover:text-green-700 text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Server error banner */}
      {serverErr && (
        <div className="mb-5 flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
          <AlertCircle size={18} className="text-red-500 mt-0.5 shrink-0" />
          <p className="text-sm text-red-700">{serverErr}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">

        {/* Customer Name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Customer Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text" name="customer_name" value={form.customer_name}
            onChange={handleChange} onBlur={handleBlur}
            placeholder="Jane Smith"
            className={`w-full text-sm border rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
              errors.customer_name ? 'border-red-400 bg-red-50' : 'border-gray-200'
            }`}
          />
          {errors.customer_name && (
            <p className="text-xs text-red-500 mt-1">{errors.customer_name}</p>
          )}
        </div>

        {/* Customer Email */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Customer Email <span className="text-red-500">*</span>
          </label>
          <input
            type="email" name="customer_email" value={form.customer_email}
            onChange={handleChange} onBlur={handleBlur}
            placeholder="jane@example.com"
            className={`w-full text-sm border rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
              errors.customer_email ? 'border-red-400 bg-red-50' : 'border-gray-200'
            }`}
          />
          {errors.customer_email && (
            <p className="text-xs text-red-500 mt-1">{errors.customer_email}</p>
          )}
        </div>

        {/* Subject */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Subject <span className="text-red-500">*</span>
          </label>
          <input
            type="text" name="subject" value={form.subject}
            onChange={handleChange} onBlur={handleBlur}
            placeholder="Brief description of your issue"
            className={`w-full text-sm border rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
              errors.subject ? 'border-red-400 bg-red-50' : 'border-gray-200'
            }`}
          />
          {errors.subject && (
            <p className="text-xs text-red-500 mt-1">{errors.subject}</p>
          )}
        </div>

        {/* Body */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Message <span className="text-red-500">*</span>
          </label>
          <textarea
            name="body" value={form.body}
            onChange={handleChange} onBlur={handleBlur}
            rows={6}
            placeholder="Please describe your issue in detail (minimum 20 characters)…"
            className={`w-full text-sm border rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none transition-colors ${
              errors.body ? 'border-red-400 bg-red-50' : 'border-gray-200'
            }`}
          />
          <div className="flex justify-between mt-1">
            {errors.body
              ? <p className="text-xs text-red-500">{errors.body}</p>
              : <span />
            }
            <span className={`text-xs ${form.body.length < 20 ? 'text-gray-400' : 'text-green-600'}`}>
              {form.body.length} / 20 min
            </span>
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Submitting…
            </>
          ) : (
            <><Send size={15} /> Submit Ticket</>
          )}
        </button>
      </form>
    </div>
  );
}
