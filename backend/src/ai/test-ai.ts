/**
 * Quick smoke-test for all four AI endpoints.
 * Run with:  npm run test:ai
 * Requires the server to be running on port 3001.
 */
import 'dotenv/config';
import https from 'https';

const BASE = 'http://localhost:3001';

function request(path: string, method: string, body?: Record<string, unknown>): Promise<any> {
  return new Promise((resolve, reject) => {
    const url = new URL(`${BASE}${path}`);
    const isHttps = url.protocol === 'https:';
    const client = isHttps ? https : require('http');

    const options = {
      hostname: url.hostname,
      port:     url.port || (isHttps ? 443 : 80),
      path:     url.pathname + url.search,
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
    };

    const req = client.request(options, (res: any) => {
      let data = '';
      res.on('data', (chunk: Buffer) => (data += chunk.toString()));
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { resolve(data); }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function get(path: string) {
  return request(path, 'GET');
}

async function post(path: string, body: Record<string, unknown> = {}) {
  return request(path, 'POST', body);
}

async function main() {
  console.log('=== SupportIQ AI Endpoint Smoke Test ===\n');

  // 1. Get first ticket id
  const list = await get('/api/tickets?limit=1');
  const ticket = list.data?.[0];
  if (!ticket) { console.error('No tickets found — did you run the seed?'); process.exit(1); }
  console.log(`Using ticket: "${ticket.subject}" (${ticket.id})\n`);

  // 2. Triage
  console.log('--- [1/4] POST /triage ---');
  const triage = await post(`/api/tickets/${ticket.id}/triage`);
  if (triage.error) { console.error('Triage failed:', triage); process.exit(1); }
  console.log('category   :', triage.triage.category);
  console.log('priority   :', triage.triage.priority);
  console.log('sentiment  :', triage.triage.sentiment);
  console.log('summary    :', triage.triage.triage_summary);
  console.log();

  // 3. Draft Reply
  console.log('--- [2/4] POST /draft-reply ---');
  const draft = await post(`/api/tickets/${ticket.id}/draft-reply`);
  if (draft.error) { console.error('Draft failed:', draft); process.exit(1); }
  console.log('draft (first 200 chars):', draft.draft?.slice(0, 200));
  console.log();

  // 4. Assess Escalation
  console.log('--- [3/4] POST /assess-escalation ---');
  const esc = await post(`/api/tickets/${ticket.id}/assess-escalation`);
  if (esc.error) { console.error('Escalation failed:', esc); process.exit(1); }
  console.log('should_escalate:', esc.should_escalate);
  console.log('reason         :', esc.reason);
  console.log('suggested_team :', esc.suggested_team ?? 'N/A');
  console.log();

  // 5. Analytics Briefing
  console.log('--- [4/4] POST /analytics/briefing ---');
  const briefing = await post('/api/analytics/briefing');
  if (briefing.error) { console.error('Briefing failed:', briefing); process.exit(1); }
  console.log('stats   :', JSON.stringify(briefing.stats));
  console.log('briefing:', briefing.briefing);
  console.log();

  // 6. Check ai_logs
  console.log('--- [✓] ai_logs verification ---');
  const Database = require('sqlite3');
  const path = require('path');
  const db = new Database.Database(path.join(__dirname, '../../supportiq.db'));
  db.all('SELECT action, model, prompt_tokens, completion_tokens, latency_ms FROM ai_logs ORDER BY created_at DESC LIMIT 4', (err: unknown, rows: unknown[]) => {
    if (err) { console.error(err); return; }
    console.log('Recent ai_logs:');
    console.table(rows);
    db.close();
    console.log('\n✅ All AI endpoints passed smoke test.');
  });
}

main().catch((err) => {
  console.error('Test script error:', err.message);
  process.exit(1);
});
