import Database from 'sqlite3';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DB_PATH = path.join(__dirname, '../../supportiq.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

const uuid = () => crypto.randomUUID();

const db = new Database.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Failed to open database:', err.message);
    process.exit(1);
  }
  console.log('Connected to SQLite database at', DB_PATH);
});

function run(sql: string, params: unknown[] = []): Promise<void> {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve();
    });
  });
}

async function runSchema(): Promise<void> {
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  // Execute each statement individually
  const statements = schema
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const stmt of statements) {
    await run(stmt);
  }
  console.log('Schema applied.');
}

const agents = [
  { id: uuid(), name: 'Alice Navarro', email: 'alice@supportiq.io', team: 'Tier-1' },
  { id: uuid(), name: 'Ben Okoro',     email: 'ben@supportiq.io',   team: 'Tier-2' },
  { id: uuid(), name: 'Clara Mensah',  email: 'clara@supportiq.io', team: 'Management' },
];

const tickets = [
  {
    id: uuid(), customer_name: 'James Wright', customer_email: 'james.w@example.com',
    subject: 'Cannot log in to my account', status: 'open', priority: 'high',
    category: 'Authentication', sentiment: 'angry',
    triage_summary: 'User locked out after repeated failed login attempts. Possible brute-force lockout.',
    body: 'I have been trying to log into my account for the past hour and keep getting an "Invalid credentials" error. I have reset my password twice already and it still does not work. This is unacceptable!',
  },
  {
    id: uuid(), customer_name: 'Priya Sharma', customer_email: 'priya.s@example.com',
    subject: 'Billing charge I did not authorize', status: 'escalated', priority: 'critical',
    category: 'Billing', sentiment: 'angry',
    triage_summary: 'Unauthorised charge detected. Requires immediate finance team review and potential refund.',
    body: 'I noticed a $149.99 charge on my credit card from your service that I did not authorize. I only signed up for the free plan. Please refund this immediately or I will dispute it with my bank.',
  },
  {
    id: uuid(), customer_name: 'Tom Ellison', customer_email: 'tom.e@example.com',
    subject: 'Feature request: dark mode', status: 'open', priority: 'low',
    category: 'Feature Request', sentiment: 'positive',
    triage_summary: 'Customer requesting dark mode UI. Log for product roadmap consideration.',
    body: 'Hey team! Love the product. One thing that would make it perfect is a dark mode option. My eyes thank you in advance.',
  },
  {
    id: uuid(), customer_name: 'Maria Lopez', customer_email: 'maria.l@example.com',
    subject: 'API rate limit too restrictive', status: 'in-progress', priority: 'medium',
    category: 'API', sentiment: 'neutral',
    triage_summary: 'Developer hitting rate limits on the free tier. May need plan upgrade or temporary limit raise.',
    body: 'We are building an integration and keep hitting the 100 req/min rate limit. Is there a way to get a higher limit even temporarily while we test?',
  },
  {
    id: uuid(), customer_name: 'David Kim', customer_email: 'david.k@example.com',
    subject: 'App crashes on iOS 17.4', status: 'open', priority: 'high',
    category: 'Bug', sentiment: 'negative',
    triage_summary: 'Reproducible crash on iOS 17.4. Escalate to mobile engineering team.',
    body: 'Your app crashes every time I try to open the reports section on my iPhone 15. Running iOS 17.4. It worked fine before the last update.',
  },
  {
    id: uuid(), customer_name: 'Susan Baxter', customer_email: 'susan.b@example.com',
    subject: 'How do I export data to CSV?', status: 'resolved', priority: 'low',
    category: 'How-To', sentiment: 'neutral',
    triage_summary: 'Simple how-to query. Answered via documentation link.',
    body: 'I need to export my transaction history to a CSV file for my accountant. I cannot find the option anywhere in the settings.',
  },
  {
    id: uuid(), customer_name: 'Omar Hassan', customer_email: 'omar.h@example.com',
    subject: 'GDPR data deletion request', status: 'in-progress', priority: 'critical',
    category: 'Compliance', sentiment: 'neutral',
    triage_summary: 'Formal GDPR Article 17 deletion request. Must be processed within 30 days. Legal team notified.',
    body: 'Under GDPR Article 17, I am formally requesting the deletion of all personal data you hold about me. Please confirm receipt and provide a timeline.',
  },
  {
    id: uuid(), customer_name: 'Linda Chen', customer_email: 'linda.c@example.com',
    subject: 'SSO integration broken after update', status: 'escalated', priority: 'critical',
    category: 'Authentication', sentiment: 'angry',
    triage_summary: 'Enterprise SSO broken for entire org post-update. P0 incident. Escalate immediately.',
    body: 'Our entire company cannot log in since your update last night. SSO with Okta is completely broken. We have 200 employees locked out. This is a P0 for us.',
  },
  {
    id: uuid(), customer_name: 'Ryan Patel', customer_email: 'ryan.p@example.com',
    subject: 'Wrong invoice amount', status: 'open', priority: 'high',
    category: 'Billing', sentiment: 'negative',
    triage_summary: 'Invoice discrepancy reported. Finance team to verify and reissue if needed.',
    body: 'My invoice #INV-2026-0451 shows $299 but I am on the $199/month plan. Please correct this and send a new invoice.',
  },
  {
    id: uuid(), customer_name: 'Emily Turner', customer_email: 'emily.t@example.com',
    subject: 'Onboarding walkthrough not loading', status: 'open', priority: 'medium',
    category: 'Bug', sentiment: 'neutral',
    triage_summary: 'Onboarding flow failing to render. Likely a JavaScript error in the tour library.',
    body: 'I just signed up and the onboarding walkthrough just shows a blank screen after the first step. Using Chrome 124 on Windows 11.',
  },
  {
    id: uuid(), customer_name: 'Carlos Reyes', customer_email: 'carlos.r@example.com',
    subject: 'Upgrade to Enterprise plan', status: 'resolved', priority: 'medium',
    category: 'Sales', sentiment: 'positive',
    triage_summary: 'Upgrade request. Routed to sales team. Successfully processed.',
    body: 'We want to upgrade our account to the Enterprise plan. Can someone from sales reach out to discuss the terms?',
  },
  {
    id: uuid(), customer_name: 'Fatima Al-Amin', customer_email: 'fatima.a@example.com',
    subject: 'Two-factor authentication not receiving SMS', status: 'in-progress', priority: 'high',
    category: 'Authentication', sentiment: 'negative',
    triage_summary: '2FA SMS delivery failure. Check SMS provider logs and escalate to infra if carrier issue.',
    body: 'I enabled two-factor authentication but I am not receiving the SMS codes. I have tried three different times and nothing arrives.',
  },
  {
    id: uuid(), customer_name: 'Nathan Brooks', customer_email: 'nathan.b@example.com',
    subject: 'Webhook endpoint not receiving events', status: 'open', priority: 'medium',
    category: 'API', sentiment: 'neutral',
    triage_summary: 'Webhook delivery failing. Verify endpoint URL and check delivery logs in dashboard.',
    body: 'I set up a webhook to https://myapp.io/hooks/supportiq but events are not arriving. I have verified the endpoint is live and returns 200.',
  },
  {
    id: uuid(), customer_name: 'Zoe Campbell', customer_email: 'zoe.c@example.com',
    subject: 'Accessibility issues with screen reader', status: 'open', priority: 'medium',
    category: 'Accessibility', sentiment: 'neutral',
    triage_summary: 'Screen reader compatibility issue. Route to front-end team for ARIA audit.',
    body: 'Several buttons in the dashboard have no accessible labels and my screen reader cannot identify them. This makes the product unusable for me.',
  },
  {
    id: uuid(), customer_name: 'Kwame Asante', customer_email: 'kwame.a@example.com',
    subject: 'Performance very slow on large datasets', status: 'in-progress', priority: 'high',
    category: 'Performance', sentiment: 'negative',
    triage_summary: 'UI slow when loading >10k records. Likely missing pagination or query optimisation needed.',
    body: 'When I load a report with more than 10,000 records the entire page freezes for 30+ seconds. This makes the reporting feature unusable for our team.',
  },
];

async function seedAgents(): Promise<void> {
  for (const agent of agents) {
    await run(
      `INSERT OR IGNORE INTO agents (id, name, email, team) VALUES (?, ?, ?, ?)`,
      [agent.id, agent.name, agent.email, agent.team],
    );
  }
  console.log(`Seeded ${agents.length} agents.`);
}

async function seedTickets(): Promise<void> {
  for (let i = 0; i < tickets.length; i++) {
    const t = tickets[i];
    // Distribute assigned agents across tickets
    const agentId = agents[i % agents.length].id;
    const escalatedTo = t.status === 'escalated' ? agents[2].email : null;

    await run(
      `INSERT OR IGNORE INTO tickets
        (id, customer_name, customer_email, subject, body, status, priority,
         category, sentiment, triage_summary, assigned_agent_id, escalated_to,
         created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '-' || ? || ' hours'), datetime('now'))`,
      [
        t.id, t.customer_name, t.customer_email, t.subject, t.body,
        t.status, t.priority, t.category, t.sentiment, t.triage_summary,
        agentId, escalatedTo,
        String((i + 1) * 3), // stagger created_at
      ],
    );
  }
  console.log(`Seeded ${tickets.length} tickets.`);
}

async function seedReplies(): Promise<void> {
  const replies = [
    {
      id: uuid(), ticket_id: tickets[0].id, author_type: 'agent',
      body: 'Hi James, I have unlocked your account and reset the lockout timer. Please try logging in again and let us know if the issue persists.',
      is_ai_draft: 0,
    },
    {
      id: uuid(), ticket_id: tickets[1].id, author_type: 'ai_draft',
      body: 'Dear Priya, we sincerely apologise for the unexpected charge. I have raised a refund request (REF-2026-0192) which will be processed within 3-5 business days. You will receive a confirmation email shortly.',
      is_ai_draft: 1,
    },
    {
      id: uuid(), ticket_id: tickets[3].id, author_type: 'agent',
      body: 'Hi Maria, I have temporarily raised your rate limit to 500 req/min for 14 days while you complete testing. Please upgrade your plan before the trial ends to keep this limit.',
      is_ai_draft: 0,
    },
    {
      id: uuid(), ticket_id: tickets[5].id, author_type: 'agent',
      body: 'Hi Susan, you can export your data by going to Settings > Data & Privacy > Export Data and selecting CSV format. Let us know if you need any further help!',
      is_ai_draft: 0,
    },
    {
      id: uuid(), ticket_id: tickets[7].id, author_type: 'ai_draft',
      body: 'Dear Linda, our engineering team has identified the root cause of the Okta SSO regression introduced in v3.14.1 and a hotfix is being deployed now. Estimated resolution time is 45 minutes. We apologise for the disruption.',
      is_ai_draft: 1,
    },
  ];

  for (const r of replies) {
    await run(
      `INSERT OR IGNORE INTO replies (id, ticket_id, author_type, body, is_ai_draft) VALUES (?, ?, ?, ?, ?)`,
      [r.id, r.ticket_id, r.author_type, r.body, r.is_ai_draft],
    );
  }
  console.log(`Seeded ${replies.length} replies.`);
}

async function main(): Promise<void> {
  try {
    await runSchema();
    await seedAgents();
    await seedTickets();
    await seedReplies();
    console.log('\n✅ Database seeded successfully.');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    db.close();
  }
}

main();
