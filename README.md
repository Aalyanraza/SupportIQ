# SupportIQ — AI-Powered Support Triage Platform

A full-stack customer support management system with integrated Gemini AI for automated ticket triage, reply drafting, escalation assessment, and analytics briefings.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7 |
| Backend | Node.js 20, Express 5, TypeScript, ts-node |
| Database | SQLite (via `sqlite3`) |
| AI | Google Gemini (`gemini-2.5-flash`) via raw HTTP fetch |
| Validation | Zod (backend schemas + AI response parsing) |

---

## Project Structure

```
supportiq-assessment/
├── backend/
│   ├── src/
│   │   ├── ai/
│   │   │   ├── client.ts        # Raw HTTP Gemini caller with 15s timeout + key scrubbing
│   │   │   ├── logger.ts        # ai_logs table writer (every Gemini call logs here)
│   │   │   ├── prompts.ts       # Prompt builders + Zod schemas for structured AI output
│   │   │   └── test-ai.ts       # Manual smoke test script
│   │   ├── db/
│   │   │   ├── index.ts         # Promise wrappers: dbAll, dbGet, dbRun
│   │   │   ├── schema.sql       # 4 tables: agents, tickets, replies, ai_logs
│   │   │   └── seed.ts          # Seeds 3 agents, 15 tickets, 5 replies
│   │   ├── routes/
│   │   │   ├── agents.ts        # GET /api/agents
│   │   │   ├── ai.ts            # 4 AI endpoints (triage, draft-reply, escalation, briefing)
│   │   │   └── tickets.ts       # Full CRUD + replies + background auto-triage
│   │   └── server.ts            # Express app, CORS, Zod error handler
│   ├── .env                     # Local env (not committed)
│   ├── .env.example
│   ├── package.json
│   ├── supportiq.db             # SQLite database file
│   └── tsconfig.json
└── frontend/
    ├── src/
    │   ├── components/
    │   │   └── Layout.tsx        # Sidebar nav shell
    │   ├── lib/
    │   │   └── api.ts            # apiGet / apiPost / apiPatch + all shared TS types
    │   ├── pages/
    │   │   ├── Inbox.tsx         # Ticket list with status/priority filters + pagination
    │   │   ├── TicketDetail.tsx  # Thread view + Run Triage + Draft Reply + Assess Escalation
    │   │   ├── SubmitTicket.tsx  # Customer-facing form with client-side validation
    │   │   ├── AgentDashboard.tsx# Per-agent stats, category breakdown, ticket queue
    │   │   └── Analytics.tsx     # Charts + AI Daily Briefing panel
    │   ├── App.tsx               # React Router setup
    │   ├── index.css             # Tailwind v4 entry (@import "tailwindcss")
    │   └── main.tsx
    ├── vite.config.ts            # @tailwindcss/vite plugin + /api proxy → :3001
    └── package.json
```

---

## Prerequisites

- **Node.js 20+** (install via [NodeSource](https://github.com/nodesource/distributions) or your package manager)
- A **Google Gemini API key** with access to `gemini-2.5-flash`
  - Get one at [aistudio.google.com](https://aistudio.google.com/app/apikey)

---

## Setup & Running

### 1. Clone

```bash
git clone <repo-url>
cd supportiq-assessment
```

### 2. Backend

```bash
cd backend
npm install
```

Copy the example env file and add your API key:

```bash
cp .env.example .env
```

Edit `backend/.env`:

```env
PORT=3001
FRONTEND_URL=http://localhost:5174
GEMINI_API_KEY=your_api_key_here
```

Seed the database (creates `supportiq.db` with 3 agents, 15 tickets, 5 replies):

```bash
npm run seed
```

Start the dev server:

```bash
npm run dev
# → SupportIQ backend running on http://localhost:3001
```

### 3. Frontend

In a new terminal:

```bash
cd frontend
npm install
npm run dev
# → Local: http://localhost:5174
```

Navigate to [http://localhost:5174](http://localhost:5174) and use the sidebar to move between all 5 screens.

---

## Environment Variables

All variables live in `backend/.env`:

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Express server port |
| `FRONTEND_URL` | `http://localhost:5173` | CORS allowed origin |
| `GEMINI_API_KEY` | — | **Required.** Google Gemini API key |

---

## API Reference

### Health

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Liveness check — returns `{ status, timestamp }` |

### Tickets

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/tickets` | Paginated list. Query params: `page`, `limit`, `status`, `priority` |
| `GET` | `/api/tickets/all` | Unpaginated list (used by dashboard) |
| `GET` | `/api/tickets/:id` | Single ticket with full reply thread |
| `POST` | `/api/tickets` | Create ticket. Triggers async background triage via Gemini |
| `PATCH` | `/api/tickets/:id` | Update `status`, `priority`, `assigned_agent_id`, `escalated_to` |
| `POST` | `/api/tickets/:id/replies` | Add a reply (agent or ai_draft) |

**Create Ticket body:**
```json
{
  "customer_name": "string (required)",
  "customer_email": "valid email (required)",
  "subject": "string (required)",
  "body": "string, min 20 chars (required)"
}
```

### Agents

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/agents` | List all agents |

### AI Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/tickets/:id/triage` | Classify category, priority, sentiment, summary. Persists result to ticket |
| `POST` | `/api/tickets/:id/draft-reply` | Generate a draft reply. Returns text only — does **not** save it |
| `POST` | `/api/tickets/:id/assess-escalation` | Boolean escalation decision with reason and suggested team |
| `POST` | `/api/analytics/briefing` | Generate a 3-5 sentence exec summary from live DB stats |

---

## AI Integration

### How It Works

Every AI action follows the same pipeline:

```
HTTP Request
  → route handler fetches ticket from SQLite
  → buildXxxPrompt() constructs the prompt string
  → callGemini() sends raw HTTP POST to Gemini REST API
  → parseJsonResponse() strips markdown fences, JSON.parses
  → ZodSchema.parse() validates structure
  → logAiCall() writes to ai_logs table
  → result returned to client (and persisted to ticket where appropriate)
```

### AI Actions

| Action | Endpoint | Saves to DB? | Output schema |
|---|---|---|---|
| Triage | `POST /:id/triage` | Yes — updates ticket row | `{ category, priority, sentiment, triage_summary }` |
| Draft Reply | `POST /:id/draft-reply` | No — returned only | `{ draft }` |
| Assess Escalation | `POST /:id/assess-escalation` | No — returned only | `{ should_escalate, reason, suggested_team }` |
| Analytics Briefing | `POST /analytics/briefing` | No — returned only | Plain text string |

### Auto-Triage on Ticket Create

When a ticket is submitted via `POST /api/tickets`, the response is returned immediately and triage runs **asynchronously in the background**. The ticket's `category`, `priority`, `sentiment`, and `triage_summary` fields are populated once Gemini responds (typically within 2-5 seconds).

### ai_logs Table

Every Gemini call is recorded:

```sql
CREATE TABLE ai_logs (
  id                TEXT PRIMARY KEY,
  ticket_id         TEXT,           -- NULL for analytics briefings
  action            TEXT NOT NULL,  -- 'triage' | 'triage-auto' | 'draft-reply' | etc.
  model             TEXT NOT NULL,
  prompt_tokens     INTEGER,
  completion_tokens INTEGER,
  latency_ms        INTEGER,
  created_at        TEXT NOT NULL
);
```

---

## Database Schema

Four tables: `agents`, `tickets`, `replies`, `ai_logs`.

Key constraints:
- `tickets.status` — `CHECK` constraint: `open | in-progress | resolved | escalated`
- `tickets.priority` — `CHECK` constraint: `low | medium | high | critical`
- `tickets.sentiment` — `CHECK` constraint: `positive | neutral | negative | angry`
- `replies.ticket_id` — `REFERENCES tickets(id) ON DELETE CASCADE`
- Foreign keys enforced via `PRAGMA foreign_keys = ON`

---

## Smoke Testing the AI

Run a live Gemini triage call against the seeded data (requires `GEMINI_API_KEY` to be set):

```bash
cd backend
npm run test:ai
```

This calls the triage prompt against a real ticket and prints the structured JSON result + token counts + latency.

---

## Design Decisions

**Raw `fetch` instead of the Gemini SDK** — The `@google/genai` SDK's internal fetch implementation fails in Node 20 due to a compatibility issue. All Gemini calls use direct `fetch()` to the REST API instead, which works reliably and keeps the dependency surface small.

**Tailwind CSS v4** — Uses the `@tailwindcss/vite` Vite plugin directly. There is no `tailwind.config.js` or `postcss.config.js` — these are not needed (and actively break things) in Tailwind v4. The CSS entry point uses `@import "tailwindcss"` instead of the v3 `@tailwind` directives.

**SQLite for persistence** — Single-file database at `backend/supportiq.db`. No external database process required. `ts-node` dynamically imports the native `sqlite3` binding.

**Background triage, non-blocking response** — `POST /api/tickets` returns `201` immediately. Triage fires in a `Promise` that is detached (`.catch()` logs failures). This keeps ticket submission snappy while AI enrichment happens in the background.

**Zod on both layers** — Request bodies are validated with Zod on the backend (returning `422` with field-level messages). AI JSON responses are also parsed through Zod schemas, so malformed model output returns a clean `422` rather than a runtime crash.

**API key safety** — `callGemini()` scrubs the raw API key from any error message before throwing, so it can never leak into client-facing `500` responses.
