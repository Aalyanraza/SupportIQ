import { z } from 'zod';

// ─── Zod Schemas ─────────────────────────────────────────────────────────────

export const TriageResponseSchema = z.object({
  category:        z.string(),
  priority:        z.enum(['low', 'medium', 'high', 'critical']),
  sentiment:       z.enum(['positive', 'neutral', 'negative', 'angry']),
  triage_summary:  z.string(),
});

export const DraftReplyResponseSchema = z.object({
  draft: z.string(),
});

export const EscalationResponseSchema = z.object({
  should_escalate: z.boolean(),
  reason:          z.string(),
  suggested_team:  z.string().optional().nullable(),
});

// ─── Prompt Builders ─────────────────────────────────────────────────────────

export function buildTriagePrompt(customerName: string, subject: string, body: string): string {
  return `You are a customer support triage AI. Analyze the following support ticket and classify it.

Customer Name: ${customerName}
Subject: ${subject}
Body:
${body}

Return a JSON object with the following fields (no markdown, just raw JSON):
{
  "category": "a short category like 'Billing', 'Bug', 'Feature Request', 'Authentication', 'API', 'Compliance', etc.",
  "priority": "one of: low, medium, high, critical",
  "sentiment": "one of: positive, neutral, negative, angry",
  "triage_summary": "a concise 1-2 sentence summary of the issue and recommended action"
}`;
}

export function buildDraftReplyPrompt(
  customerName: string,
  subject:      string,
  body:         string,
  triageSummary?: string,
): string {
  const context = triageSummary
    ? `\nInternal Triage Summary: ${triageSummary}`
    : '';

  return `You are a helpful customer support agent. Draft a professional, empathetic reply to this customer ticket.${context}

Customer Name: ${customerName}
Subject: ${subject}
Body:
${body}

Return a JSON object with the following field (no markdown, just raw JSON):
{
  "draft": "your drafted reply here"
}`;
}

export function buildEscalationPrompt(
  customerName:   string,
  subject:        string,
  body:           string,
  category:       string | null,
  priority:       string | null,
  triageSummary?: string | null,
): string {
  return `You are a senior support manager. Decide whether this ticket should be escalated to a specialized team.

Customer Name: ${customerName}
Subject: ${subject}
Body:
${body}

Category: ${category ?? 'Unknown'}
Priority: ${priority ?? 'Unknown'}
Triage Summary: ${triageSummary ?? 'None'}

Return a JSON object with the following fields (no markdown, just raw JSON):
{
  "should_escalate": true or false,
  "reason": "a brief explanation of why escalation is or is not needed",
  "suggested_team": "(optional) the team name if escalation is recommended, e.g., 'Finance', 'Engineering', 'Legal', 'Management'"
}`;
}

export function buildAnalyticsBriefingPrompt(stats: {
  totalTickets:        number;
  openTickets:         number;
  inProgressTickets:   number;
  resolvedTickets:     number;
  escalatedTickets:    number;
  avgResolutionTimeHrs?: number;
  topCategories?:      Array<{ category: string; count: number }>;
}): string {
  const categoriesSummary = stats.topCategories
    ? stats.topCategories.map((c) => `${c.category} (${c.count})`).join(', ')
    : 'N/A';

  return `You are a support analytics AI. Generate a concise executive briefing (3-5 sentences) based on the following ticket statistics:

Total Tickets: ${stats.totalTickets}
Open: ${stats.openTickets}
In Progress: ${stats.inProgressTickets}
Resolved: ${stats.resolvedTickets}
Escalated: ${stats.escalatedTickets}
Avg Resolution Time: ${stats.avgResolutionTimeHrs ? `${stats.avgResolutionTimeHrs.toFixed(1)} hours` : 'N/A'}
Top Categories: ${categoriesSummary}

Provide actionable insights for the support manager. Return plain text (no JSON, no markdown).`;
}

// ─── JSON Parser with Fallback ───────────────────────────────────────────────

/**
 * Attempts to parse Gemini's response as JSON.
 * Strips markdown code fences if present.
 */
export function parseJsonResponse<T>(raw: string): T {
  let cleaned = raw.trim();

  // Strip markdown code fences: ```json ... ``` or ``` ... ```
  if (cleaned.startsWith('```')) {
    cleaned = cleaned
      .replace(/^```(?:json)?\n?/i, '')
      .replace(/\n?```$/, '')
      .trim();
  }

  return JSON.parse(cleaned) as T;
}
