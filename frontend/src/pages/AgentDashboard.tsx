import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiGet, type Ticket, type Agent } from '../lib/api';
import { Inbox, Clock, CheckCircle, AlertTriangle, Layers } from 'lucide-react';

// ─── Status colours ───────────────────────────────────────────────────────────
const STATUS_COLORS: Record<string, string> = {
  open:          'bg-blue-100 text-blue-700',
  'in-progress': 'bg-yellow-100 text-yellow-700',
  resolved:      'bg-green-100 text-green-700',
  escalated:     'bg-red-100 text-red-700',
};

// ─── Stat card ────────────────────────────────────────────────────────────────
function StatCard({
  label, value, icon: Icon, color,
}: { label: string; value: string | number; icon: React.ElementType; color: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex items-center gap-4">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>
        <Icon size={18} />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

// ─── Mini bar ─────────────────────────────────────────────────────────────────
function MiniBar({ label, count, max, color }: { label: string; count: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((count / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-32 text-gray-600 truncate text-xs">{label}</span>
      <div className="flex-1 bg-gray-100 rounded-full h-2">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-6 text-right text-xs font-medium text-gray-700">{count}</span>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function AgentDashboard() {
  const navigate = useNavigate();
  const [agents, setAgents]             = useState<Agent[]>([]);
  const [allTickets, setAllTickets]     = useState<Ticket[]>([]);
  const [selectedId, setSelectedId]     = useState<string>('');
  const [loading, setLoading]           = useState(true);

  useEffect(() => {
    Promise.all([
      apiGet<Agent[]>('/agents'),
      apiGet<Ticket[]>('/tickets/all'),
    ]).then(([a, t]) => {
      setAgents(a);
      setAllTickets(t);
      if (a.length > 0) setSelectedId(a[0].id);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const agent = agents.find((a) => a.id === selectedId);

  // Filter tickets for this agent
  const myTickets = allTickets.filter((t) => t.assigned_agent_id === selectedId);

  // Status breakdown
  const byStatus = myTickets.reduce<Record<string, number>>((acc, t) => {
    acc[t.status] = (acc[t.status] ?? 0) + 1;
    return acc;
  }, {});

  // Category breakdown
  const byCategory = myTickets.reduce<Record<string, number>>((acc, t) => {
    if (t.category) acc[t.category] = (acc[t.category] ?? 0) + 1;
    return acc;
  }, {});
  const topCategories = Object.entries(byCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const maxCat = topCategories[0]?.[1] ?? 1;

  const resolved   = byStatus['resolved']    ?? 0;
  const escalated  = byStatus['escalated']   ?? 0;
  const inProgress = byStatus['in-progress'] ?? 0;
  const open       = byStatus['open']        ?? 0;

  if (loading) return <div className="p-8 text-gray-400 text-sm">Loading dashboard…</div>;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Agent Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">Per-agent ticket metrics and queue</p>
        </div>

        {/* Agent selector */}
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} — {a.team}
            </option>
          ))}
        </select>
      </div>

      {agent && (
        <>
          {/* Agent info strip */}
          <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-5 py-4 mb-6 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
              {agent.name.split(' ').map((n) => n[0]).join('')}
            </div>
            <div>
              <p className="font-semibold text-gray-900">{agent.name}</p>
              <p className="text-xs text-gray-500">{agent.email} · {agent.team} team</p>
            </div>
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard label="Total Assigned"    value={myTickets.length} icon={Inbox}         color="bg-indigo-50 text-indigo-600" />
            <StatCard label="Open"              value={open}             icon={Clock}          color="bg-blue-50 text-blue-600" />
            <StatCard label="Resolved"          value={resolved}         icon={CheckCircle}    color="bg-green-50 text-green-600" />
            <StatCard label="Escalated"         value={escalated}        icon={AlertTriangle}  color="bg-red-50 text-red-600" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
            {/* Status breakdown */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <Layers size={15} /> Status Breakdown
              </h2>
              {Object.keys(STATUS_COLORS).map((s) => (
                <div key={s} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLORS[s]}`}>{s}</span>
                  <span className="text-sm font-semibold text-gray-800">{byStatus[s] ?? 0}</span>
                </div>
              ))}
            </div>

            {/* Category breakdown */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <h2 className="text-sm font-semibold text-gray-700 mb-4">Categories Handled</h2>
              {topCategories.length === 0 ? (
                <p className="text-sm text-gray-400">No categorised tickets yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {topCategories.map(([cat, cnt]) => (
                    <MiniBar
                      key={cat} label={cat} count={cnt} max={maxCat}
                      color={inProgress > resolved ? 'bg-yellow-400' : 'bg-indigo-400'}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Ticket queue */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-700">
                Ticket Queue ({myTickets.length})
              </h2>
            </div>
            {myTickets.length === 0 ? (
              <p className="p-5 text-sm text-gray-400">No tickets assigned to this agent.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    {['Subject', 'Status', 'Priority', 'Category', 'Created'].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {myTickets.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => navigate(`/tickets/${t.id}`)}
                      className="hover:bg-indigo-50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-gray-900 max-w-xs truncate">{t.subject}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLORS[t.status] ?? 'bg-gray-100 text-gray-600'}`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{t.priority ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{t.category ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{new Date(t.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
