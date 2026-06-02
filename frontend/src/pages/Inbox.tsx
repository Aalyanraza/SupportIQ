import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiGet, type Ticket, type PaginatedTickets, type Agent } from '../lib/api';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';

// ─── Badge helpers ────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  open:         'bg-blue-100 text-blue-700',
  'in-progress':'bg-yellow-100 text-yellow-700',
  resolved:     'bg-green-100 text-green-700',
  escalated:    'bg-red-100 text-red-700',
};

const PRIORITY_COLORS: Record<string, string> = {
  low:      'bg-gray-100 text-gray-600',
  medium:   'bg-yellow-100 text-yellow-700',
  high:     'bg-orange-100 text-orange-700',
  critical: 'bg-red-100 text-red-700',
};

function Badge({ value, colorMap }: { value: string | null; colorMap: Record<string, string> }) {
  if (!value) return <span className="text-gray-400">—</span>;
  const cls = colorMap[value] ?? 'bg-gray-100 text-gray-600';
  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {value}
    </span>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function Inbox() {
  const navigate = useNavigate();

  const [tickets, setTickets]   = useState<Ticket[]>([]);
  const [agents, setAgents]     = useState<Agent[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState<string | null>(null);
  const [page, setPage]         = useState(1);
  const [totalPages, setTotal]  = useState(1);
  const [status, setStatus]     = useState('');
  const [priority, setPriority] = useState('');

  const agentMap = Object.fromEntries(agents.map((a) => [a.id, a.name]));

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (status)   params.set('status', status);
      if (priority) params.set('priority', priority);
      const data = await apiGet<PaginatedTickets>(`/tickets?${params}`);
      setTickets(data.data);
      setTotal(data.pagination.totalPages);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load tickets');
    } finally {
      setLoading(false);
    }
  }, [page, status, priority]);

  // Fetch agents once
  useEffect(() => {
    apiGet<Agent[]>('/agents').then(setAgents).catch(() => {});
  }, []);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  // Reset to page 1 when filters change
  const handleStatusChange = (v: string) => { setStatus(v); setPage(1); };
  const handlePriorityChange = (v: string) => { setPriority(v); setPage(1); };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inbox</h1>
          <p className="text-sm text-gray-500 mt-0.5">All customer support tickets</p>
        </div>
        <button
          onClick={fetchTickets}
          className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <select
          value={status}
          onChange={(e) => handleStatusChange(e.target.value)}
          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in-progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="escalated">Escalated</option>
        </select>

        <select
          value={priority}
          onChange={(e) => handlePriorityChange(e.target.value)}
          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="py-16 text-center text-gray-400 text-sm">Loading tickets…</div>
        ) : error ? (
          <div className="py-16 text-center text-red-500 text-sm">{error}</div>
        ) : tickets.length === 0 ? (
          <div className="py-16 text-center text-gray-400 text-sm">No tickets match your filters.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {['Subject', 'Customer', 'Status', 'Priority', 'Category', 'Assigned To', 'Created'].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {tickets.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => navigate(`/tickets/${t.id}`)}
                  className="hover:bg-indigo-50 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3 font-medium text-gray-900 max-w-xs truncate">{t.subject}</td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{t.customer_name}</div>
                    <div className="text-xs text-gray-400">{t.customer_email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge value={t.status} colorMap={STATUS_COLORS} />
                  </td>
                  <td className="px-4 py-3">
                    <Badge value={t.priority} colorMap={PRIORITY_COLORS} />
                  </td>
                  <td className="px-4 py-3 text-gray-500">{t.category ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">
                    {t.assigned_agent_id ? (agentMap[t.assigned_agent_id] ?? 'Unknown') : '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                    {new Date(t.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {!loading && !error && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="flex items-center gap-1 text-sm px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-colors"
            >
              <ChevronLeft size={14} /> Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="flex items-center gap-1 text-sm px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-colors"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
