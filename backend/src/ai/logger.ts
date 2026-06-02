import crypto from 'crypto';
import { dbRun } from '../db';

/**
 * Writes one record to the ai_logs table.
 * Called after every Gemini API call — success or failure.
 */
export async function logAiCall(
  ticketId:         string | null,
  action:           string,
  model:            string,
  promptTokens:     number,
  completionTokens: number,
  latencyMs:        number,
): Promise<void> {
  const id  = crypto.randomUUID();
  const now = new Date().toISOString();

  await dbRun(
    `INSERT INTO ai_logs
       (id, ticket_id, action, model, prompt_tokens, completion_tokens, latency_ms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, ticketId, action, model, promptTokens, completionTokens, latencyMs, now],
  );
}
