import { Router, Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { callGemini, MODEL } from '../ai/client';
import { logAiCall } from '../ai/logger';
import {
  buildTriagePrompt,
  buildDraftReplyPrompt,
  buildEscalationPrompt,
  buildAnalyticsBriefingPrompt,
  parseJsonResponse,
  TriageResponseSchema,
  DraftReplyResponseSchema,
  EscalationResponseSchema,
} from '../ai/prompts';
import { dbGet, dbRun, dbAll } from '../db';

const router = Router({ mergeParams: true });

// ─── Types ────────────────────────────────────────────────────────────────────

interface Ticket {
  id: string;
  customer_name: string;
  customer_email: string;
  subject: string;
  body: string;
  status: string;
  priority: string | null;
  category: string | null;
  sentiment: string | null;
  triage_summary: string | null;
  assigned_agent_id: string | null;
  escalated_to: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Helper: safe AI error ────────────────────────────────────────────────────

function safeAiError(err: unknown, res: Response, next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(422).json({
      error: 'AI returned invalid structured output',
      issues: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
    return;
  }
  next(err);
}

// ─── POST /api/tickets/:id/triage ─────────────────────────────────────────────

router.post('/:id/triage', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ticket = await dbGet<Ticket>('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) { res.status(404).json({ error: 'Ticket not found' }); return; }

    const prompt = buildTriagePrompt(ticket.customer_name, ticket.subject, ticket.body);
    const { text, promptTokens, completionTokens, latencyMs } = await callGemini(prompt);

    const parsed = TriageResponseSchema.parse(parseJsonResponse(text));

    // Persist triage fields back to ticket
    await dbRun(
      `UPDATE tickets SET category=?, priority=?, sentiment=?, triage_summary=?, updated_at=? WHERE id=?`,
      [parsed.category, parsed.priority, parsed.sentiment, parsed.triage_summary, new Date().toISOString(), ticket.id],
    );

    await logAiCall(ticket.id, 'triage', MODEL, promptTokens, completionTokens, latencyMs);

    const updated = await dbGet<Ticket>('SELECT * FROM tickets WHERE id = ?', [ticket.id]);
    res.json({ triage: parsed, ticket: updated });
  } catch (err) {
    safeAiError(err, res, next);
  }
});

// ─── POST /api/tickets/:id/draft-reply ────────────────────────────────────────

router.post('/:id/draft-reply', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ticket = await dbGet<Ticket>('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) { res.status(404).json({ error: 'Ticket not found' }); return; }

    const prompt = buildDraftReplyPrompt(
      ticket.customer_name,
      ticket.subject,
      ticket.body,
      ticket.triage_summary ?? undefined,
    );
    const { text, promptTokens, completionTokens, latencyMs } = await callGemini(prompt);

    const parsed = DraftReplyResponseSchema.parse(parseJsonResponse(text));

    await logAiCall(ticket.id, 'draft-reply', MODEL, promptTokens, completionTokens, latencyMs);

    // Return draft only — do NOT persist as sent
    res.json({ draft: parsed.draft });
  } catch (err) {
    safeAiError(err, res, next);
  }
});

// ─── POST /api/tickets/:id/assess-escalation ──────────────────────────────────

router.post('/:id/assess-escalation', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ticket = await dbGet<Ticket>('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) { res.status(404).json({ error: 'Ticket not found' }); return; }

    const prompt = buildEscalationPrompt(
      ticket.customer_name,
      ticket.subject,
      ticket.body,
      ticket.category,
      ticket.priority,
      ticket.triage_summary,
    );
    const { text, promptTokens, completionTokens, latencyMs } = await callGemini(prompt);

    const parsed = EscalationResponseSchema.parse(parseJsonResponse(text));

    await logAiCall(ticket.id, 'assess-escalation', MODEL, promptTokens, completionTokens, latencyMs);

    res.json(parsed);
  } catch (err) {
    safeAiError(err, res, next);
  }
});

// ─── POST /api/analytics/briefing ─────────────────────────────────────────────
// Note: mounted separately at /api/analytics/briefing in server.ts

export async function analyticsBriefingHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Auto-compute stats from DB if not provided in body
    const countRow = await dbGet<{
      total: number; open: number; in_progress: number; resolved: number; escalated: number;
    }>(`SELECT
         COUNT(*) as total,
         SUM(CASE WHEN status='open' THEN 1 ELSE 0 END) as open,
         SUM(CASE WHEN status='in-progress' THEN 1 ELSE 0 END) as in_progress,
         SUM(CASE WHEN status='resolved' THEN 1 ELSE 0 END) as resolved,
         SUM(CASE WHEN status='escalated' THEN 1 ELSE 0 END) as escalated
       FROM tickets`);

    const categoryRows = await dbAll<{ category: string; count: number }>(
      `SELECT category, COUNT(*) as count FROM tickets WHERE category IS NOT NULL GROUP BY category ORDER BY count DESC LIMIT 5`,
    );

    const stats = {
      totalTickets:      countRow?.total      ?? 0,
      openTickets:       countRow?.open       ?? 0,
      inProgressTickets: countRow?.in_progress ?? 0,
      resolvedTickets:   countRow?.resolved   ?? 0,
      escalatedTickets:  countRow?.escalated  ?? 0,
      topCategories:     categoryRows,
      ...req.body, // allow caller to override/supplement
    };

    const prompt = buildAnalyticsBriefingPrompt(stats);
    const { text, promptTokens, completionTokens, latencyMs } = await callGemini(prompt);

    await logAiCall(null, 'analytics-briefing', MODEL, promptTokens, completionTokens, latencyMs);

    res.json({ briefing: text.trim(), stats });
  } catch (err) {
    next(err);
  }
}

export default router;
