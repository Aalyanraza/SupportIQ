const BASE_URL = '/api';

class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      message = body.error ?? body.message ?? message;
    } catch {
      // ignore parse errors
    }
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`);
  return handleResponse<T>(res);
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    body !== undefined ? JSON.stringify(body) : undefined,
  });
  return handleResponse<T>(res);
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method:  'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  });
  return handleResponse<T>(res);
}

// ─── Shared Types ─────────────────────────────────────────────────────────────

export interface Ticket {
  id:                string;
  customer_name:     string;
  customer_email:    string;
  subject:           string;
  body:              string;
  status:            'open' | 'in-progress' | 'resolved' | 'escalated';
  priority:          'low' | 'medium' | 'high' | 'critical' | null;
  category:          string | null;
  sentiment:         'positive' | 'neutral' | 'negative' | 'angry' | null;
  triage_summary:    string | null;
  assigned_agent_id: string | null;
  escalated_to:      string | null;
  created_at:        string;
  updated_at:        string;
}

export interface Reply {
  id:          string;
  ticket_id:   string;
  author_type: 'agent' | 'ai_draft';
  body:        string;
  is_ai_draft: number;
  created_at:  string;
}

export interface TicketWithReplies extends Ticket {
  replies: Reply[];
}

export interface PaginatedTickets {
  data: Ticket[];
  pagination: {
    page:       number;
    limit:      number;
    total:      number;
    totalPages: number;
  };
}

export interface Agent {
  id:         string;
  name:       string;
  email:      string;
  team:       string;
  created_at: string;
}

export interface TriageResult {
  triage: {
    category:       string;
    priority:       string;
    sentiment:      string;
    triage_summary: string;
  };
  ticket: Ticket;
}

export interface EscalationResult {
  should_escalate: boolean;
  reason:          string;
  suggested_team?: string | null;
}

export interface AnalyticsBriefing {
  briefing: string;
  stats: {
    totalTickets:      number;
    openTickets:       number;
    inProgressTickets: number;
    resolvedTickets:   number;
    escalatedTickets:  number;
    topCategories:     Array<{ category: string; count: number }>;
  };
}
