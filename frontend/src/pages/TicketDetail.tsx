import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  apiGet, apiPost, apiPatch,
  type TicketWithReplies, type Ticket, type Reply,
  type TriageResult, type EscalationResult,
} from '../lib/api';
import {
  ArrowLeft, Bot, User, Zap, MessageSquare, AlertTriangle, RefreshCw,
} from 'lucide-react';

// ─── Badge helpers ────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  open: 'bg-blue-100 text-blue-700', 'in-progress': 'bg-yellow-100 text-yellow-700',
  resolved: 'bg-green-100 text-green-700', escalated: 'bg-red-100 text-red-700',
};
const PRIORITY_COLORS: Record<string, string> = {
  low: 'bg-gray-100 text-gray-600', medium: 'bg-yellow-100 text-yellow-700',
  high: 'bg-orange-100 text-orange-700', critical: 'bg-red-100 text-red-700',
};
const SENTIMENT_COLORS: Record<string, string> = {
  positive: 'bg-green-100 text-green-700', neutral: 'bg-gray-100 text-gray-600',
  negative: 'bg-orange-100 text-orange-700', angry: 'bg-red-100 text-red-700',
};

function Badge({ value, colorMap }: { value: string | null | undefined; colorMap: Record<string, string> }) {
  if (!value) return <span className="text-gray-400 text-xs">—</span>;
  const cls = colorMap[value] ?? 'bg-gray-100 text-gray-600';
  return <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>{value}</span>;
}

function AiButton({
  label, icon: Icon, onClick, loading, loadingLabel, disabled = false, variant = 'default',
}: {
  label: string; icon: React.ElementType; onClick: () => void;
  loading: boolean; loadingLabel: string; disabled?: boolean;
  variant?: 'default' | 'danger' | 'success';
}) {
  const base = 'flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50';
  const variants = {
    default: 'bg-indigo-600 text-white hover:bg-indigo-700',
    danger:  'bg-red-600 text-white hover:bg-red-700',
    success: 'bg-green-600 text-white hover:bg-green-700',
  };
  return (
    <button onClick={onClick} disabled={loading || disabled} className={`${base} ${variants[variant]}`}>
      {loading ? <RefreshCw size={14} className="animate-spin" /> : <Icon size={14} />}
      {loading ? loadingLabel : label}
    </button>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [ticket, setTicket]   = useState<TicketWithReplies | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  // Triage
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageError, setTriageError]     = useState<string | null>(null);

  // Draft reply
  const [draftLoading, setDraftLoading]   = useState(false);
  const [draftError, setDraftError]       = useState<string | null>(null);
  const [draftText, setDraftText]         = useState('');
  const [saveLoading, setSaveLoading]     = useState(false);
  const [savedMsg, setSavedMsg]           = useState('');

  // Escalation
  const [escLoading, setEscLoading]   = useState(false);
  const [escError, setEscError]       = useState<string | null>(null);
  const [escResult, setEscResult]     = useState<EscalationResult | null>(null);
  const [escConfirm, setEscConfirm]   = useState(false);

  async function fetchTicket() {
    setLoading(true); setError(null);
    try {
      const data = await apiGet<TicketWithReplies>(`/tickets/${id}`);
      setTicket(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load ticket');
    } finally { setLoading(false); }
  }

  useEffect(() => { if (id) fetchTicket(); }, [id]);

  // ── AI: Triage ──────────────────────────────────────────────────────────────
  async function handleTriage() {
    setTriageLoading(true); setTriageError(null);
    try {
      const result = await apiPost<TriageResult>(`/tickets/${id}/triage`);
      setTicket((prev) => prev ? { ...prev, ...result.ticket, replies: prev.replies } : prev);
    } catch (e) {
      setTriageError(e instanceof Error ? e.message : 'Triage failed');
    } finally { setTriageLoading(false); }
  }

  // ── AI: Draft Reply ─────────────────────────────────────────────────────────
  async function handleDraft() {
    setDraftLoading(true); setDraftError(null); setDraftText(''); setSavedMsg('');
    try {
      const result = await apiPost<{ draft: string }>(`/tickets/${id}/draft-reply`);
      setDraftText(result.draft);
    } catch (e) {
      setDraftError(e instanceof Error ? e.message : 'Draft generation failed');
    } finally { setDraftLoading(false); }
  }

  async function handleSaveReply() {
    if (!draftText.trim()) return;
    setSaveLoading(true); setSavedMsg('');
    try {
      const reply = await apiPost<Reply>(`/tickets/${id}/replies`, {
        body: draftText, author_type: 'agent', is_ai_draft: true,
      });
      setTicket((prev) => prev ? { ...prev, replies: [...prev.replies, reply] } : prev);
      setDraftText('');
      setSavedMsg('Reply saved successfully.');
    } catch (e) {
      setSavedMsg(e instanceof Error ? e.message : 'Save failed');
    } finally { setSaveLoading(false); }
  }

  // ── AI: Assess Escalation ───────────────────────────────────────────────────
  async function handleEscalation() {
    setEscLoading(true); setEscError(null); setEscResult(null); setEscConfirm(false);
    try {
      const result = await apiPost<EscalationResult>(`/tickets/${id}/assess-escalation`);
      setEscResult(result);
    } catch (e) {
      setEscError(e instanceof Error ? e.message : 'Escalation assessment failed');
    } finally { setEscLoading(false); }
  }

  async function handleConfirmEscalation() {
    setEscConfirm(true);
    try {
      const updated = await apiPatch<Ticket>(`/tickets/${id}`, {
        status: 'escalated',
        escalated_to: escResult?.suggested_team ?? 'Management',
      });
      setTicket((prev) => prev ? { ...prev, ...updated } : prev);
      setEscResult(null);
    } catch (e) {
      setEscError(e instanceof Error ? e.message : 'Escalation failed');
    } finally { setEscConfirm(false); }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  if (loading) return <div className="p-8 text-gray-400 text-sm">Loading ticket…</div>;
  if (error)   return <div className="p-8 text-red-500 text-sm">{error}</div>;
  if (!ticket) return null;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Back */}
      <button onClick={() => navigate('/')} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 mb-5 transition-colors">
        <ArrowLeft size={14} /> Back to Inbox
      </button>

      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 mb-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-gray-900 truncate">{ticket.subject}</h1>
            <p className="text-sm text-gray-500 mt-1">
              From <span className="font-medium text-gray-700">{ticket.customer_name}</span>
              {' '}·{' '}<a href={`mailto:${ticket.customer_email}`} className="text-indigo-600 hover:underline">{ticket.customer_email}</a>
              {' '}·{' '}{new Date(ticket.created_at).toLocaleString()}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Badge value={ticket.status}   colorMap={STATUS_COLORS} />
            <Badge value={ticket.priority} colorMap={PRIORITY_COLORS} />
          </div>
        </div>
        <p className="mt-4 text-gray-700 text-sm leading-relaxed whitespace-pre-wrap bg-gray-50 rounded-lg p-4 border border-gray-100">
          {ticket.body}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* ── Left: Thread + Draft ─────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Message thread */}
          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <MessageSquare size={15} /> Replies ({ticket.replies.length})
            </h2>
            {ticket.replies.length === 0 ? (
              <p className="text-sm text-gray-400">No replies yet.</p>
            ) : (
              <div className="space-y-4">
                {ticket.replies.map((r: Reply) => (
                  <div key={r.id} className={`flex gap-3 ${r.author_type === 'ai_draft' ? 'flex-row-reverse' : ''}`}>
                    <div className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-white text-xs ${r.is_ai_draft ? 'bg-indigo-500' : 'bg-gray-500'}`}>
                      {r.is_ai_draft ? <Bot size={13} /> : <User size={13} />}
                    </div>
                    <div className={`flex-1 rounded-lg px-4 py-3 text-sm leading-relaxed ${r.is_ai_draft ? 'bg-indigo-50 border border-indigo-100 text-indigo-900' : 'bg-gray-50 border border-gray-100 text-gray-800'}`}>
                      <p className="font-medium text-xs mb-1 text-gray-400">
                        {r.is_ai_draft ? 'AI Draft' : 'Agent'} · {new Date(r.created_at).toLocaleString()}
                      </p>
                      <p className="whitespace-pre-wrap">{r.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Draft Reply Panel */}
          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <Bot size={15} /> AI Draft Reply
              </h2>
              <AiButton
                label="Generate Draft" icon={Zap}
                onClick={handleDraft} loading={draftLoading}
                loadingLabel="Generating…"
              />
            </div>

            {draftError && <p className="text-red-500 text-xs mb-3">{draftError}</p>}

            {draftText && (
              <div className="space-y-3">
                <p className="text-xs text-amber-600 font-medium bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  ⚠️ AI-generated draft — review before sending.
                </p>
                <textarea
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  rows={8}
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleSaveReply}
                    disabled={saveLoading || !draftText.trim()}
                    className="bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                  >
                    {saveLoading ? 'Saving…' : 'Send Reply'}
                  </button>
                  <button onClick={() => setDraftText('')} className="text-sm text-gray-500 hover:text-gray-700">
                    Discard
                  </button>
                  {savedMsg && <span className="text-sm text-green-600">{savedMsg}</span>}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* ── Right: Triage + Escalation ───────────────────────────────────── */}
        <div className="space-y-5">

          {/* Triage Panel */}
          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <Zap size={15} /> Triage
              </h2>
              <AiButton
                label="Run Triage" icon={Zap}
                onClick={handleTriage} loading={triageLoading}
                loadingLabel="Triaging…"
              />
            </div>

            {triageError && <p className="text-red-500 text-xs mb-2">{triageError}</p>}

            {ticket.triage_summary || ticket.category ? (
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wide mb-1">Category</dt>
                  <dd className="font-medium text-gray-800">{ticket.category ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wide mb-1">Priority</dt>
                  <dd><Badge value={ticket.priority} colorMap={PRIORITY_COLORS} /></dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wide mb-1">Sentiment</dt>
                  <dd><Badge value={ticket.sentiment} colorMap={SENTIMENT_COLORS} /></dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wide mb-1">Summary</dt>
                  <dd className="text-gray-700 leading-relaxed">{ticket.triage_summary ?? '—'}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-gray-400">No triage data yet. Click "Run Triage" to analyse this ticket.</p>
            )}
          </section>

          {/* Escalation Panel */}
          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <AlertTriangle size={15} /> Escalation
              </h2>
              <AiButton
                label="Assess" icon={AlertTriangle}
                onClick={handleEscalation} loading={escLoading}
                loadingLabel="Assessing…"
                variant="danger"
              />
            </div>

            {escError && <p className="text-red-500 text-xs mb-2">{escError}</p>}

            {ticket.status === 'escalated' && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700 font-medium mb-3">
                This ticket is escalated → {ticket.escalated_to ?? 'Management'}
              </div>
            )}

            {escResult && (
              <div className={`rounded-lg border px-4 py-3 text-sm space-y-2 ${escResult.should_escalate ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
                <p className="font-semibold">
                  {escResult.should_escalate
                    ? '⚠️ Escalation Recommended'
                    : '✅ No Escalation Needed'}
                </p>
                <p className="text-gray-700">{escResult.reason}</p>
                {escResult.suggested_team && (
                  <p className="text-xs text-gray-500">Suggested team: <strong>{escResult.suggested_team}</strong></p>
                )}
                {escResult.should_escalate && ticket.status !== 'escalated' && (
                  <button
                    onClick={handleConfirmEscalation}
                    disabled={escConfirm}
                    className="mt-2 w-full bg-red-600 text-white text-xs font-medium py-2 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
                  >
                    {escConfirm ? 'Escalating…' : 'Confirm Escalation'}
                  </button>
                )}
              </div>
            )}

            {!escResult && ticket.status !== 'escalated' && (
              <p className="text-sm text-gray-400">Click "Assess" to get an AI escalation recommendation.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
