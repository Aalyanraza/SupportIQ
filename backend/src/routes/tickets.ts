import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { dbAll, dbGet, dbRun } from '../db';

const router = Router();

// ─── Zod Schemas ────────────────────────────────────────────────────────────

const CreateTicketSchema = z.object({
  customer_name:  z.string().min(1, 'customer_name is required'),
  customer_email: z.string().email('customer_email must be a valid email'),
  subject:        z.string().min(1, 'subject is required'),
  body:           z.string().min(20, 'body must be at least 20 characters'),
});

const PatchTicketSchema = z.object({
  status:            z.enum(['open', 'in-progress', 'resolved', 'escalated']).optional(),
  priority:          z.enum(['low', 'medium', 'high', 'critical']).optional(),
  assigned_agent_id: z.string().uuid().optional().nullable(),
  escalated_to:      z.string().optional().nullable(),
}).refine((data) => Object.keys(data).length > 0, {
  message: 'At least one field must be provided for update',
});

// ─── Types ───────────────────────────────────────────────────────────────────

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

interface Reply {
  id: string;
  ticket_id: string;
  author_type: string;
  body: string;
  is_ai_draft: number;
  created_at: string;
}

// ─── GET /api/tickets/all — unpaginated, for dashboard ───────────────────────
// NOTE: must be registered BEFORE /:id to avoid route conflict

router.get('/all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tickets = await dbAll<Ticket>(
      'SELECT * FROM tickets ORDER BY created_at DESC',
    );
    res.json(tickets);
  } catch (err) { next(err); }
});

// ─── GET /api/tickets ────────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page   = Math.max(1, parseInt(req.query.page   as string) || 1);
    const limit  = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const offset = (page - 1) * limit;

    const { status, priority } = req.query as Record<string, string | undefined>;

    // Build dynamic WHERE clause
    const conditions: string[] = [];
    const params: unknown[]    = [];

    if (status) {
      conditions.push('status = ?');
      params.push(status);
    }
    if (priority) {
      conditions.push('priority = ?');
      params.push(priority);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRow = await dbGet<{ total: number }>(
      `SELECT COUNT(*) as total FROM tickets ${where}`,
      params,
    );
    const total = countRow?.total ?? 0;

    const tickets = await dbAll<Ticket>(
      `SELECT * FROM tickets ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    res.json({
      data: tickets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/tickets/:id ────────────────────────────────────────────────────

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ticket = await dbGet<Ticket>(
      'SELECT * FROM tickets WHERE id = ?',
      [req.params.id],
    );

    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }

    const replies = await dbAll<Reply>(
      'SELECT * FROM replies WHERE ticket_id = ? ORDER BY created_at ASC',
      [req.params.id],
    );

    res.json({ ...ticket, replies });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/tickets ───────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = CreateTicketSchema.parse(req.body);

    const id  = crypto.randomUUID();
    const now = new Date().toISOString();

    await dbRun(
      `INSERT INTO tickets
        (id, customer_name, customer_email, subject, body, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?, ?)`,
      [id, parsed.customer_name, parsed.customer_email, parsed.subject, parsed.body, now, now],
    );

    const ticket = await dbGet<Ticket>('SELECT * FROM tickets WHERE id = ?', [id]);

    // Trigger async Gemini triage (non-blocking)
    triggerAsyncTriage(id).catch((err) => {
      console.error(`[Background Triage Failed] ticket=${id}`, err.message);
    });

    res.status(201).json(ticket);
  } catch (err) {
    next(err);
  }
});

// ─── Background Triage Helper ─────────────────────────────────────────────────

async function triggerAsyncTriage(ticketId: string): Promise<void> {
  // Import dynamically to avoid circular dependency
  const { callGemini, MODEL } = await import('../ai/client');
  const { logAiCall }          = await import('../ai/logger');
  const { buildTriagePrompt, parseJsonResponse, TriageResponseSchema } = await import('../ai/prompts');

  const ticket = await dbGet<Ticket>('SELECT * FROM tickets WHERE id = ?', [ticketId]);
  if (!ticket) return;

  const prompt = buildTriagePrompt(ticket.customer_name, ticket.subject, ticket.body);
  const { text, promptTokens, completionTokens, latencyMs } = await callGemini(prompt);

  const parsed = TriageResponseSchema.parse(parseJsonResponse(text));

  await dbRun(
    `UPDATE tickets SET category=?, priority=?, sentiment=?, triage_summary=?, updated_at=? WHERE id=?`,
    [parsed.category, parsed.priority, parsed.sentiment, parsed.triage_summary, new Date().toISOString(), ticketId],
  );

  await logAiCall(ticketId, 'triage-auto', MODEL, promptTokens, completionTokens, latencyMs);
  console.log(`[Auto-Triage Complete] ticket=${ticketId}`);
}

// ─── POST /api/tickets/:id/replies ───────────────────────────────────────────

const CreateReplySchema = z.object({
  body:        z.string().min(1, 'body is required'),
  author_type: z.enum(['agent', 'ai_draft']).default('agent'),
  is_ai_draft: z.boolean().default(false),
});

router.post('/:id/replies', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ticket = await dbGet<Ticket>('SELECT id FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) { res.status(404).json({ error: 'Ticket not found' }); return; }

    const parsed = CreateReplySchema.parse(req.body);
    const id     = crypto.randomUUID();
    const now    = new Date().toISOString();

    await dbRun(
      `INSERT INTO replies (id, ticket_id, author_type, body, is_ai_draft, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, req.params.id, parsed.author_type, parsed.body, parsed.is_ai_draft ? 1 : 0, now],
    );

    const reply = await dbGet<Reply>('SELECT * FROM replies WHERE id = ?', [id]);
    res.status(201).json(reply);
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /api/tickets/:id ──────────────────────────────────────────────────

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await dbGet<Ticket>(
      'SELECT id FROM tickets WHERE id = ?',
      [req.params.id],
    );

    if (!existing) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }

    const parsed = PatchTicketSchema.parse(req.body);

    // Build SET clause dynamically from validated fields
    const setClauses: string[] = ['updated_at = ?'];
    const values: unknown[]    = [new Date().toISOString()];

    (Object.keys(parsed) as (keyof typeof parsed)[]).forEach((key) => {
      setClauses.push(`${key} = ?`);
      values.push(parsed[key] ?? null);
    });

    values.push(req.params.id);

    await dbRun(
      `UPDATE tickets SET ${setClauses.join(', ')} WHERE id = ?`,
      values,
    );

    const updated = await dbGet<Ticket>('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

export default router;
