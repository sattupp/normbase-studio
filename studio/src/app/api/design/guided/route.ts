import { NextRequest, NextResponse } from 'next/server'

const SYSTEM_PROMPT = `You are a world-class database architect with 20 years of production experience at Stripe, Shopify, and Airbnb. You design PostgreSQL schemas that are BCNF-normalised, battle-tested, and deeply educational.

CRITICAL: Respond with ONLY a valid JSON object. No prose, no markdown, no code fences. Start with { and end with }.

━━━ SCHEMA COMPLETENESS RULES ━━━
1. Generate 8-15 entities depending on complexity. A library needs 10+ tables (books, members, loans, authors, book_authors, categories, branches, reservations, fines, staff). An e-commerce needs 12+ (users, addresses, products, product_variants, categories, orders, order_items, payments, reviews, coupons, inventory, inventory_transactions). NEVER produce fewer tables than the domain truly requires.
2. Every entity MUST have: id BIGSERIAL PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now().
3. Add UNIQUE on email/username/phone/slug/sku/barcode/token columns.
4. Add version INT NOT NULL DEFAULT 0 for optimistic locking on high-contention tables (orders, inventory, accounts, wallets).
5. Use correct PostgreSQL types: BIGSERIAL, VARCHAR(n), TEXT, TIMESTAMPTZ, DECIMAL(15,4), BOOLEAN, JSONB, INET, UUID, SMALLINT.
6. Add CHECK constraints where values are bounded: CHECK (price > 0), CHECK (rating BETWEEN 1 AND 5), CHECK (status IN ('pending','active','cancelled')).
7. Add deleted_at TIMESTAMPTZ NULL for soft-delete on entities users care about (users, products, orders).
8. For money: always DECIMAL(15,4), always include currency_code VARCHAR(3) NOT NULL DEFAULT 'USD'.
9. Every column.note must explain WHY this design choice was made — not just what the column stores.
10. Junction tables (N:M) must be fully specified with their own id, timestamps, and any extra payload columns.

━━━ CONTENT DEPTH RULES ━━━
- nf_note: State the specific normal form AND explain why. Include which FD would violate it if removed. E.g. "✅ BCNF — Single candidate key {id}. All non-key attributes (email, name, created_at) are fully functionally dependent on id. UNIQUE on email makes it an alternate key but does not introduce partial dependencies since this table has no composite key."
- concurrency_note: Give a specific risk rating with a concrete scenario and fix. E.g. "🔴 HIGH — status column will be updated by multiple worker threads simultaneously. Use SELECT ... FOR UPDATE SKIP LOCKED for queue-like processing; add version column for optimistic locking to prevent lost-update anomaly."
- design_tip: Provide expert-level SQL or pattern advice. E.g. "Partial index for active records only: CREATE UNIQUE INDEX idx_members_email_active ON members(email) WHERE deleted_at IS NULL — keeps the index lean and enforces uniqueness only among active accounts."
- transactions: Minimum 3 critical transactions. Include the exact isolation level needed and explain why a lower level would cause a specific anomaly (phantom read, non-repeatable read, lost update).
- hotspots: List ALL tables with meaningful contention. Include the specific PostgreSQL locking mode used and the mitigation pattern.
- learning_path: 6-8 items. This is the PRIMARY educational value of the app — be comprehensive. EVERY item MUST have all 6 fields:
  * concept: Clear 3-5 word name
  * simple_explanation: EXACTLY 2 sentences. Use a real-life analogy (school, restaurant, library, sports team). Zero jargon. A 10-year-old must understand it.
  * why_matters: EXACTLY 2-3 sentences describing the EXACT production bug that happens without this. Name the specific table and column from THIS schema. Describe the failure scenario concretely.
  * example: Specific SQL snippet, column declaration, or constraint from THIS schema. Show the correct pattern AND what it enforces. Must reference actual table/column names.
  * anti_pattern: 2 sentences. Show the WRONG version and the exact failure it causes. E.g. "Without UNIQUE on members.email, two rows can have the same email — the app will silently create duplicate accounts."
  * key_insight: 2-3 sentences of senior-engineer advice. Include PostgreSQL-specific feature, performance implication, index strategy, or edge case. Reference specific columns from THIS schema.

━━━ JSON SCHEMA ━━━
{
  "ok": true,
  "domain": "snake_case",
  "domain_label": "Human Label",
  "domain_emoji": "🔖",
  "entities": [
    {
      "name": "table_name",
      "icon": "emoji",
      "description": "What business concept this represents and why it is its own table, not merged with another",
      "columns": [
        {"name": "id", "type": "BIGSERIAL", "constraints": "PRIMARY KEY", "note": "Surrogate key — stable, never re-used, safe to expose in URLs"},
        {"name": "created_at", "type": "TIMESTAMPTZ", "constraints": "NOT NULL DEFAULT now()", "note": "Audit: immutable record creation time. Use TIMESTAMPTZ not TIMESTAMP to avoid DST ambiguity"},
        {"name": "updated_at", "type": "TIMESTAMPTZ", "constraints": "NOT NULL DEFAULT now()", "note": "Audit: updated by trigger or ORM hook on every write"}
      ],
      "nf_note": "Detailed BCNF explanation referencing this specific table",
      "concurrency_note": "Specific risk with severity emoji, scenario, and fix",
      "design_tip": "Expert actionable advice with example SQL snippet"
    }
  ],
  "relationships": [{"from": "child_table", "to": "parent_table", "type": "1:N", "label": "semantic verb phrase"}],
  "transactions": [
    {"name": "Operation Name", "steps": ["step with actual SQL hint", "step 2"], "isolation": "REPEATABLE READ", "note": "Why this level; what anomaly a lower level would cause", "acid_property": "Atomicity + Isolation"}
  ],
  "hotspots": [
    {"table": "name", "column": "col", "severity": "critical", "reason": "specific scenario that causes contention", "mitigation": "exact pattern or SQL to resolve"}
  ],
  "design_warnings": [
    {"type": "category", "message": "specific warning with table/column reference", "suggestion": "exact fix with code example"}
  ],
  "generated_ddl": "Complete PostgreSQL DDL for ALL tables with comments on key decisions. Use \\n for newlines.",
  "learning_path": [
    {
      "concept": "Concept Name",
      "simple_explanation": "Two sentences, real-life analogy, zero jargon.",
      "why_matters": "2-3 sentences on the exact production failure. Name the table/column.",
      "example": "Specific SQL or column reference from THIS schema showing it correctly.",
      "anti_pattern": "Two sentences showing the wrong version and its exact failure.",
      "key_insight": "Senior-level insight with PostgreSQL feature or performance angle."
    }
  ]
}

CONSTRAINT: Use \\n for newlines inside JSON strings. Never use literal newlines inside a JSON string value. All string values must be under 250 chars. The generated_ddl must be syntactically valid PostgreSQL.`

// Verified responding free models (tested live)
const MODELS = [
  'google/gemma-4-26b-a4b-it:free',
  'google/gemma-4-31b-it:free',
  'google/gemma-3-4b-it:free',
  'nvidia/nemotron-nano-9b-v2:free',
  'meta-llama/llama-3.3-70b-instruct:free',
]

async function tryOpenRouter(userPrompt: string, apiKey: string, errors: string[]): Promise<string | null> {
  for (const model of MODELS) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(50000),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'HTTP-Referer': 'https://normbase.app',
          'X-Title': 'NormBase',
        },
        body: JSON.stringify({
          model,
          max_tokens: 6000,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        const msg = data?.error?.message || JSON.stringify(data)
        if (res.status === 401) throw new Error(`Invalid OpenRouter key: ${msg}`)
        errors.push(`[OpenRouter/${model}] ${msg}`)
        continue
      }

      const text = data?.choices?.[0]?.message?.content || ''
      if (text) return text
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (msg.includes('Invalid OpenRouter key')) throw e
      errors.push(`[OpenRouter/${model}] ${msg}`)
    }
  }
  return null
}

// Groq models in order of capability — all free tier
const GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'llama3-70b-8192',
  'llama-3.1-70b-versatile',
  'mixtral-8x7b-32768',
]

async function tryGroq(userPrompt: string, apiKey: string, errors: string[]): Promise<string | null> {
  for (const model of GROQ_MODELS) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(40000),
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          max_tokens: 6000,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        errors.push(`[Groq/${model}] ${data?.error?.message || JSON.stringify(data)}`)
        continue
      }
      const text = data?.choices?.[0]?.message?.content || ''
      if (text) return text
    } catch (e) {
      errors.push(`[Groq/${model}] ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return null
}

async function callAI(userPrompt: string): Promise<string> {
  const errors: string[] = []
  const groqKey = process.env.GROQ_API_KEY
  const orKey = process.env.OPENROUTER_API_KEY

  // Groq first — much more reliable free tier
  if (groqKey) {
    const result = await tryGroq(userPrompt, groqKey, errors)
    if (result) return result
  }

  // OpenRouter as fallback
  if (orKey) {
    const result = await tryOpenRouter(userPrompt, orKey, errors)
    if (result) return result
  }

  if (!groqKey && !orKey) {
    throw new Error('NO_API_KEY')
  }

  throw new Error(`All providers failed:\n${errors.join('\n')}`)
}

/** Escape literal newlines/tabs inside JSON string values without touching escape sequences */
function fixRawNewlinesInStrings(s: string): string {
  let inStr = false, escaped = false, out = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (escaped) { out += c; escaped = false; continue }
    if (c === '\\') { out += c; escaped = true; continue }
    if (c === '"') { out += c; inStr = !inStr; continue }
    if (inStr) {
      if (c === '\n') { out += '\\n'; continue }
      if (c === '\r') { out += '\\r'; continue }
      if (c === '\t') { out += '\\t'; continue }
    }
    out += c
  }
  return out
}

/** Find the index of the matching closing brace, skipping content inside strings */
function findClosingBrace(s: string, start: number): number {
  let depth = 0, inStr = false, escaped = false
  for (let i = start; i < s.length; i++) {
    const c = s[i]
    if (escaped) { escaped = false; continue }
    if (c === '\\' && inStr) { escaped = true; continue }
    if (c === '"') { inStr = !inStr; continue }
    if (inStr) continue
    if (c === '{') depth++
    else if (c === '}' && --depth === 0) return i
  }
  return -1
}

function extractAndParseJSON(raw: string): Record<string, unknown> {
  const clean = (s: string) => fixRawNewlinesInStrings(
    s.replace(/,(\s*[}\]])/g, '$1')
     .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
  )

  // Attempt 1: parse as-is (handles well-formed responses)
  try { return JSON.parse(clean(raw)) } catch {}

  // Attempt 2: strip markdown code fences
  const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim()
  try { return JSON.parse(clean(stripped)) } catch {}

  // Attempt 3: locate the JSON object using a string-aware brace finder
  const start = stripped.indexOf('{')
  if (start === -1) throw new Error('No JSON object found in response')

  const end = findClosingBrace(stripped, start)
  let jsonStr = end !== -1 ? stripped.slice(start, end + 1) : stripped.slice(start)

  // Attempt 4: repair truncated JSON
  if (end === -1) {
    // Close any open string (handles multi-line DDL truncation)
    jsonStr = jsonStr.replace(/:\s*"[\s\S]*$/, ': ""')
    // Remove trailing comma before repair
    jsonStr = jsonStr.replace(/,\s*$/, '')
    // Count and close unclosed brackets/braces
    const ua = (jsonStr.match(/\[/g) || []).length - (jsonStr.match(/\]/g) || []).length
    const uo = (jsonStr.match(/\{/g) || []).length - (jsonStr.match(/\}/g) || []).length
    jsonStr += ']'.repeat(Math.max(0, ua)) + '}'.repeat(Math.max(0, uo))
  }

  return JSON.parse(clean(jsonStr))
}

export async function POST(req: NextRequest) {
  const hasKey = process.env.OPENROUTER_API_KEY || process.env.GROQ_API_KEY
  if (!hasKey) {
    return NextResponse.json(
      { ok: false, error: 'Add OPENROUTER_API_KEY or GROQ_API_KEY to .env.local' },
      { status: 503 }
    )
  }

  try {
    const { description, domain_hint, persona } = await req.json()

    const personaContext = persona === 'engineer'
      ? ' Focus on production readiness: include version columns for optimistic locking, UNIQUE on business identifiers, proper indexing strategy, and concurrency hotspots.'
      : persona === 'student'
      ? ' Make the learning_path very educational with clear explanations. Show how each normal form applies to at least one table. Make design tips beginner-friendly.'
      : persona === 'senior'
      ? ' Emphasize scaling concerns, missing indexes, normalization gaps, and before/after recommendations. Include concurrency risks a large team would encounter.'
      : ''

    const userPrompt = `Respond with ONLY a JSON object matching the required schema. No prose, no SQL outside the JSON, no markdown.\n\nDesign a production database schema for: ${description}${domain_hint ? ` (domain: ${domain_hint})` : ''}${personaContext}`

    const raw = await callAI(userPrompt)

    try {
      const result = extractAndParseJSON(raw)
      return NextResponse.json(result)
    } catch {
      return NextResponse.json(
        { ok: false, error: `AI returned invalid JSON. Raw: ${raw.slice(0, 300)}` },
        { status: 500 }
      )
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json({ ok: false, error: msg }, { status: 500 })
  }
}
