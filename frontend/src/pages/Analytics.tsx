import { useEffect, useState } from 'react';
import { apiGet, apiPost, type Ticket, type AnalyticsBriefing } from '../lib/api';
import { Bot, RefreshCw, BarChart3, TrendingUp, Tag } from 'lucide-react';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  open:          'bg-blue-500',
  'in-progress': 'bg-yellow-500',
  resolved:      'bg-green-500',
  escalated:     'bg-red-500',
};
const STATUS_TEXT: Record<string, string> = {
  open:          'text-blue-700 bg-blue-50 border-blue-200',
  'in-progress': 'text-yellow-700 bg-yellow-50 border-yellow-200',
  resolved:      'text-green-700 bg-green-50 border-green-200',
  escalated:     'text-red-700 bg-red-50 border-red-200',
};

/** Group tickets by day (last 7 days) */
function buildVolume(tickets: Ticket[]): { label: string; count: number }[] {
  const days: { label: string; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const dateStr = d.toISOString().slice(0, 10);
    const count = tickets.filter((t) => t.created_at.slice(0, 10) === dateStr).length;
    days.push({ label, count });
  }
  return days;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function HorizontalBar({
  label, count, total, colorClass,
}: { label: string; count: number; total: number; colorClass: string }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-gray-600">
        <span className="capitalize font-medium">{label}</span>
        <span>{count} ({pct}%)</span>
      </div>
      <div className="w-full bg-gray-100 rounded-full h-3">
        <div className={`h-3 rounded-full ${colorClass} transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function VolumeChart({ data }: { data: { label: string; count: number }[] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  return (
    <div className="flex items-end gap-2 h-28 pt-2">
      {data.map((d) => (
        <div key={d.label} className="flex-1 flex flex-col items-center gap-1">
          <span className="text-xs text-gray-500">{d.count > 0 ? d.count : ''}</span>
          <div
            className="w-full bg-indigo-500 rounded-t-sm transition-all duration-500 min-h-[2px]"
            style={{ height: `${Math.max((d.count / max) * 80, d.count > 0 ? 8 : 2)}px` }}
          />
          <span className="text-[10px] text-gray-400 text-center leading-tight"
            style={{ writingMode: 'initial' }}>
            {d.label.split(',')[0]}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Analytics() {
  const [tickets, setTickets]       = useState<Ticket[]>([]);
  const [loading, setLoading]       = useState(true);
  const [briefing, setBriefing]     = useState<AnalyticsBriefing | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingError, setBriefingError]     = useState<string | null>(null);
  const [briefingTs, setBriefingTs] = useState<string | null>(null);

  useEffect(() => {
    apiGet<Ticket[]>('/tickets/all')
      .then(setTickets)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // ── Derived stats ──────────────────────────────────────────────────────────
  const total      = tickets.length;
  const byStatus   = tickets.reduce<Record<string, number>>((acc, t) => {
    acc[t.status] = (acc[t.status] ?? 0) + 1;
    return acc;
  }, {});

  const byCategory = tickets.reduce<Record<string, number>>((acc, t) => {
    if (t.category) acc[t.category] = (acc[t.category] ?? 0) + 1;
    return acc;
  }, {});
  const top3 = Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const volume = buildVolume(tickets);

  async function handleBriefing() {
    setBriefingLoading(true);
    setBriefingError(null);
    try {
      const result = await apiPost<AnalyticsBriefing>('/analytics/briefing');
      setBriefing(result);
      setBriefingTs(new Date().toLocaleString());
    } catch (e) {
      setBriefingError(e instanceof Error ? e.message : 'Failed to generate briefing');
    } finally {
      setBriefingLoading(false);
    }
  }

  if (loading) return <div className="p-8 text-gray-400 text-sm">Loading analytics…</div>;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Manager Analytics</h1>
        <p className="text-sm text-gray-500 mt-0.5">Live ticket data + AI executive briefing</p>
      </div>

      {/* ── AI Briefing Panel ─────────────────────────────────────────────── */}
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
            <Bot size={15} className="text-indigo-500" /> AI Daily Briefing
          </h2>
          <button
            onClick={handleBriefing}
            disabled={briefingLoading}
            className="flex items-center gap-2 bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {briefingLoading
              ? <><RefreshCw size={13} className="animate-spin" /> Generating…</>
              : <><Bot size={13} /> Generate Briefing</>
            }
          </button>
        </div>

        {briefingError && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
            {briefingError}
          </div>
        )}

        {briefingLoading && (
          <div className="bg-indigo-50 border border-indigo-100 rounded-lg px-4 py-6 text-sm text-indigo-600 text-center">
            <RefreshCw size={18} className="animate-spin mx-auto mb-2" />
            Loading AI response…
          </div>
        )}

        {briefing && !briefingLoading && (
          <div className="space-y-3">
            {/* Disclaimer */}
            <p className="text-xs text-amber-600 font-medium bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              ⚠️ AI-generated summary — verify against raw data.
            </p>
            {/* Briefing text */}
            <div className="bg-gray-50 rounded-lg border border-gray-100 px-4 py-4">
              <p className="text-sm text-gray-800 leading-relaxed">{briefing.briefing}</p>
            </div>
            <p className="text-xs text-gray-400">Generated at {briefingTs}</p>
          </div>
        )}

        {!briefing && !briefingLoading && !briefingError && (
          <p className="text-sm text-gray-400">
            Click "Generate Briefing" to get an AI-powered executive summary of current support metrics.
          </p>
        )}
      </section>

      {/* ── Charts row ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">

        {/* Ticket counts by status */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <BarChart3 size={15} /> Tickets by Status
          </h2>
          <div className="space-y-3">
            {Object.entries(STATUS_COLORS).map(([s, barColor]) => (
              <HorizontalBar
                key={s} label={s}
                count={byStatus[s] ?? 0}
                total={total}
                colorClass={barColor}
              />
            ))}
          </div>
          <div className="mt-4 pt-3 border-t border-gray-100 flex justify-between text-xs text-gray-500">
            <span>Total tickets</span>
            <span className="font-semibold text-gray-800">{total}</span>
          </div>
        </div>

        {/* Volume over 7 days */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <TrendingUp size={15} /> Volume — Last 7 Days
          </h2>
          <VolumeChart data={volume} />
          <p className="text-xs text-gray-400 mt-3 text-center">
            {volume.reduce((s, d) => s + d.count, 0)} tickets this week
          </p>
        </div>

        {/* Top 3 categories */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <Tag size={15} /> Top Categories
          </h2>
          {top3.length === 0 ? (
            <p className="text-sm text-gray-400">No category data yet.</p>
          ) : (
            <div className="space-y-3">
              {top3.map(([cat, cnt], i) => (
                <div key={cat} className="flex items-center gap-3">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${
                    i === 0 ? 'bg-indigo-600' : i === 1 ? 'bg-indigo-400' : 'bg-indigo-200 text-indigo-700'
                  }`}>
                    {i + 1}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">{cat}</p>
                    <p className="text-xs text-gray-400">{cnt} ticket{cnt !== 1 ? 's' : ''}</p>
                  </div>
                  <div className="flex gap-0.5">
                    {Array.from({ length: Math.min(cnt, 5) }).map((_, j) => (
                      <div key={j} className="w-1.5 h-6 bg-indigo-400 rounded-full opacity-80" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* All categories summary */}
          {Object.keys(byCategory).length > 3 && (
            <p className="text-xs text-gray-400 mt-4 border-t border-gray-100 pt-3">
              +{Object.keys(byCategory).length - 3} more categories
            </p>
          )}
        </div>
      </div>

      {/* ── Status summary strip ──────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Object.entries(STATUS_COLORS).map(([s]) => (
          <div key={s} className={`rounded-xl border px-4 py-3 ${STATUS_TEXT[s] ?? 'bg-gray-50 border-gray-200 text-gray-700'}`}>
            <p className="text-2xl font-bold">{byStatus[s] ?? 0}</p>
            <p className="text-xs font-medium capitalize mt-0.5">{s}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
