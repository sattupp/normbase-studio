# NormBase

NormBase is a database schema design tool built on Next.js 14. It lets you generate production-ready schemas from a plain English description, learn normalization by designing tables yourself with a live tutor watching your work, audit existing DDL against normal forms, and reference the full DBMS theory curriculum with working SQL examples.

Everything runs in the browser. There is no backend server, no database, and no account system. The only external dependency is a free AI API key.

---

## What you can do with it

**Schema Architect**
Describe any system in plain English. NormBase generates 8-15 normalized tables complete with PostgreSQL DDL, an ER diagram, normalization justification per table, index recommendations, concurrency analysis, and a step-by-step migration plan. A chat panel lets you keep refining the schema conversationally after generation.

**Learn by Building**
Type any system name and NormBase infers the domain (or calls the AI to figure it out for you). You then design every table yourself while a tutor panel gives hints based on what you have built so far. A live intelligence panel scores your schema from 0-100 and flags every missing primary key, foreign key, audit column, and UNIQUE constraint in real time.

**Audit DDL**
Paste any set of CREATE TABLE statements and get a full normalization audit: 1NF through BCNF, functional dependencies, detected concurrency hazards, suggested decomposition SQL, and an index recommendation list.

**DBMS Theory Reference**
A complete revision reference organized as an accordion. Covers normalization, keys, relationships, constraints, ACID and isolation levels, indexing strategies, all SQL join types, functional dependencies, Armstrong's axioms, optimistic and pessimistic locking, window functions, CTEs, views, triggers, and schema design principles. All examples are runnable PostgreSQL.

---

## Tech stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js 14 App Router | Server components + API routes in one repo, no separate server process needed |
| Language | TypeScript 5 | End-to-end type safety across API routes and components |
| Styling | Tailwind CSS 3 | Utility-first, no stylesheet to maintain |
| Animation | Framer Motion 11 | Declarative transitions, good AnimatePresence for mode switching |
| ER Diagram | React Flow (@xyflow/react) | Production-grade graph renderer, handles auto-layout well |
| Icons | Lucide React | Tree-shakeable, consistent stroke weight |
| Primary AI | Groq (Llama 3.3 70B) | Dedicated inference hardware, consistent sub-1s response on free tier |
| Fallback AI | OpenRouter | Routes to multiple free open-weight models when Groq is rate-limited |

---

## Getting started

### Prerequisites

- Node.js 18 or later
- npm 9 or later
- A free Groq API key (OpenRouter is optional but recommended as fallback)

Get a Groq key at [console.groq.com/keys](https://console.groq.com/keys). Sign in with Google, create a key, copy it. No credit card, no paid plan.

Get an OpenRouter key at [openrouter.ai/keys](https://openrouter.ai/keys) if you want automatic failover. Also free.

### Installation

```bash
git clone https://github.com/sattupp/normbase-studio.git
cd normbase-studio/studio
npm install
```

### Configuration

```bash
cp .env.local.example .env.local
```

Open `.env.local` and set your key:

```env
GROQ_API_KEY=gsk_your_key_here
```

If you also have an OpenRouter key:

```env
OPENROUTER_API_KEY=sk-or-v1-your_key_here
```

One key is sufficient. Both keys together give automatic provider failover.

The `.env.local` file is in `.gitignore` and will never be committed.

### Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Project structure

```
normbase-studio/
├── studio/                                   The entire application
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx                    Root HTML, font loading, metadata
│   │   │   ├── page.tsx                      Application shell and mode router
│   │   │   └── api/
│   │   │       ├── analyze/route.ts          POST /api/analyze
│   │   │       ├── design/
│   │   │       │   ├── guided/route.ts       POST /api/design/guided
│   │   │       │   ├── chat/route.ts         POST /api/design/chat
│   │   │       │   └── infer-goal/route.ts   POST /api/design/infer-goal
│   │   │       └── health/route.ts           GET  /api/health
│   │   ├── components/
│   │   │   ├── scratch-builder.tsx           Learn by Building mode
│   │   │   ├── dbms-theory.tsx               Theory reference accordion
│   │   │   ├── guided-design-wizard.tsx      Schema Architect results viewer
│   │   │   ├── live-intelligence-panel.tsx   Real-time schema health scorer
│   │   │   ├── schema-whiteboard.tsx         React Flow ER diagram
│   │   │   ├── results-dashboard.tsx         DDL audit results display
│   │   │   ├── design-chat.tsx               Schema refinement chat sidebar
│   │   │   └── analysis-steps.tsx            Analysis progress stepper
│   │   └── lib/
│   │       ├── api.ts                        Typed fetch wrappers
│   │       ├── types.ts                      Shared TypeScript interfaces
│   │       └── utils.ts                      cn(), demo data, utilities
│   ├── .env.local.example                    Environment variable template
│   ├── .gitignore
│   ├── next.config.mjs
│   ├── tailwind.config.ts
│   ├── postcss.config.mjs
│   └── tsconfig.json
└── README.md
```

---

## Architecture

### Application state

`page.tsx` is the application state machine. It owns four modes:

```
landing   Homepage with feature cards and entry points
design    Schema Architect (AI generates) or Learn by Building (user builds)
analyze   DDL input form and normalization audit results
theory    DBMS theory accordion reference
```

Mode transitions are driven by top-level state:

```ts
type AppMode = 'landing' | 'design' | 'analyze' | 'theory'
const [mode, setMode] = useState<AppMode>('landing')
```

All AI call results, loading state, and navigation state live here and flow down as props.

### API routes

Each route in `src/app/api/` is a stateless server function. It receives user input, constructs a prompt, calls the AI provider waterfall, parses the JSON response, and returns it. No sessions, no database writes, no side effects.

```
Browser                    Next.js server             AI provider
   |                            |                          |
   |--- POST /api/design/guided |                          |
   |   { prompt: string }       |                          |
   |                            |--- Groq API call ------->|
   |                            |<-- JSON response --------|
   |<-- GuidedSchema object ----|
```

The API key is read from `process.env` on the server. It is never serialized into a response or rendered client-side.

### AI provider strategy

All four AI routes use the same waterfall pattern. Groq is attempted first because it runs Llama 70B on dedicated inference hardware with consistent sub-second latency. OpenRouter is the fallback, routing to free open-weight models when Groq is rate-limited.

```
Request
  |
  +-- Groq: llama-3.3-70b-versatile -----> 200 OK? Return response.
  |                                         Non-200 or timeout? Continue.
  +-- Groq: llama3-70b-8192 -------------> 200 OK? Return response.
  |                                         Non-200 or timeout? Continue.
  +-- OpenRouter: google/gemma-3-27b-it -> 200 OK? Return response.
  |                                         Non-200 or timeout? Continue.
  +-- OpenRouter: llama-3.3-70b ---------> 200 OK? Return response.
                                            Non-200 or timeout? 503 error.
```

Each provider attempt is wrapped in a try/catch. A failed attempt silently falls through to the next. The user only sees an error if all four attempts fail simultaneously, which is rare with both providers configured.

### Domain inference for Learn by Building

When a user enters a system description, `inferGoalContext()` in `scratch-builder.tsx` runs a set of regex patterns to detect known domains (railway booking, library, e-commerce, hospital, banking, food delivery). If a match is found, a pre-written `GoalContext` object is returned immediately with expected table names and domain-specific production tips.

If no pattern matches, the app calls `POST /api/design/infer-goal`, which asks the AI to return a `GoalContext` for the described system. This lets the tutor give accurate domain-aware hints for any system, not just the built-in presets.

```ts
type GoalContext = {
  domain: string           // Human-readable domain label
  expectedTables: string[] // Tables the tutor expects to see built
  domainTips: string[]     // Production gotchas specific to this domain
  raw: string              // Original user input
}
```

The hint engine (`computeHint`) uses this context to produce progressive feedback as the user builds:

- No tables yet: prompt to create the first expected table
- Some tables missing: list what is still absent
- All tables present, constraints missing: flag missing PKs, FKs, audit columns
- Schema complete: surface domain-specific tips (locking strategies, unique constraints, edge cases)

### Schema Architect data flow

```
User submits description
  -> POST /api/design/guided
  -> AI generates JSON: tables, DDL, ER relationships, normalization notes,
     migration steps, concurrency analysis, index recommendations
  -> GuidedDesignWizard renders tabs: Schema / DDL / ER Diagram / Notes / Migration
  -> DesignChat sidebar injects current schema as context for refinement messages
```

### Audit DDL data flow

```
User pastes DDL
  -> POST /api/analyze
  -> AI performs 1NF -> 2NF -> 3NF -> BCNF analysis
  -> Returns: violations per form, functional dependencies, concurrency hazards,
     decomposition SQL, index recommendations
  -> ResultsDashboard renders each normal form as a collapsible section
```

---

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | Yes (or OpenRouter) | Groq API key. Free at console.groq.com/keys |
| `OPENROUTER_API_KEY` | No | OpenRouter key for fallback. Free at openrouter.ai/keys |

Both variables are server-side only. They are read inside Next.js API routes and never exposed to the client bundle.

---

## Deployment

### Vercel

Vercel is the recommended deployment target. The application is a standard Next.js app with no special infrastructure requirements.

```
1. Push this repository to GitHub.
2. Go to vercel.com, create a new project, import the repository.
3. Set the Root Directory to: studio
4. Under Environment Variables, add GROQ_API_KEY with your key value.
5. Deploy. The app is live in under a minute.
```

Every push to `main` triggers an automatic redeploy.

### Custom domain

```
1. Purchase a domain from any registrar.
2. In Vercel, go to your project Settings -> Domains -> Add Domain.
3. Vercel provides a CNAME target (e.g. cname.vercel-dns.com).
4. In your registrar's DNS settings, add a CNAME record pointing to that target.
5. SSL is provisioned automatically within a few minutes.
```

---

## Development notes

Run type checking:

```bash
cd studio
npx tsc --noEmit
```

The only pre-existing type error is in `guided-design-wizard.tsx` at line 468 (`Type 'null' cannot be used as an index type`). It is a known issue, does not affect runtime behavior, and is not related to any recent changes.

Clean install if something is broken:

```bash
rm -rf node_modules .next package-lock.json
npm install
npm run dev
```

---

## License

MIT

