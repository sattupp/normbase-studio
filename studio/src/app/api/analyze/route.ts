import { NextRequest, NextResponse } from 'next/server'

const SYSTEM_PROMPT = `You are an expert database architect and normalization specialist. Analyze the given SQL DDL and return ONLY a valid JSON object — no prose, no markdown fences, no extra text.

Required JSON shape:
{
  "original_tables": [
    {
      "name": "table_name",
      "highest_normal_form": "1NF|2NF|3NF|BCNF",
      "columns": [
        {"name": "col", "type": "VARCHAR(255)", "is_pk": false, "is_fk": false, "nullable": true, "referenced_table": null}
      ],
      "candidate_keys": [["id"], ["email"]]
    }
  ],
  "normalization": {
    "highest_normal_form": "1NF|2NF|3NF|BCNF",
    "functional_dependencies": [
      {"determinant": ["id"], "dependent": ["name","email"], "is_heuristic": false, "confidence": 1.0, "source": "primary_key"}
    ],
    "candidate_keys": [["id"]],
    "normal_form_assessments": [
      {
        "normal_form": "1NF",
        "passes": true,
        "violations": [],
        "explanation": "All columns are atomic with no repeating groups."
      },
      {
        "normal_form": "2NF",
        "passes": true,
        "violations": [{"type": "Partial Dependency", "explanation": "col depends on part of composite key", "determinant": ["id"], "dependent": "col"}],
        "explanation": "Explanation of 2NF status."
      },
      {
        "normal_form": "3NF",
        "passes": false,
        "violations": [{"type": "Transitive Dependency", "explanation": "city_name depends on zip_code, not the PK"}],
        "explanation": "Explanation of 3NF status."
      },
      {
        "normal_form": "BCNF",
        "passes": false,
        "violations": [{"type": "Non-Trivial FD", "explanation": "determinant is not a superkey"}],
        "explanation": "Explanation of BCNF status."
      }
    ],
    "decomposed_tables": [
      {"name": "table_normalized", "attributes": ["id","col1","col2"], "candidate_keys": [["id"]], "normal_form": "BCNF", "source_table": "original_table"}
    ],
    "lossless_join": true
  },
  "anomalies": [
    {"type": "update_anomaly", "table": "orders", "description": "Changing customer address requires updating all order rows", "severity": "high"}
  ],
  "schema_smells": [
    {"type": "missing_index", "severity": "high", "description": "No index on foreign key column orders.customer_id — full table scan on every join"}
  ],
  "concurrency": {
    "overall_risk_score": 65,
    "summary": "Medium concurrency risk. Race conditions possible on balance updates without optimistic locking.",
    "risks": [
      {
        "risk_type": "Lost Update",
        "severity": "critical",
        "table": "accounts",
        "column": "balance",
        "description": "Two concurrent transactions can both read and update balance, losing one write",
        "cause": "No version/etag column for optimistic locking",
        "mitigation": "Add version INT DEFAULT 0 and use WHERE version = $old_version in UPDATE",
        "isolation_level_fix": "SERIALIZABLE or optimistic locking",
        "performance_impact": "High — serialized writes reduce throughput",
        "example_fix": "UPDATE accounts SET balance = $new, version = version+1 WHERE id = $id AND version = $ver"
      }
    ]
  },
  "migration": {
    "up_sql": "-- Migration SQL to normalize the schema\nALTER TABLE ...\nCREATE TABLE ...",
    "down_sql": "-- Rollback SQL\nDROP TABLE ...",
    "steps": [
      {"step": 1, "action": "Create normalized table", "sql": "CREATE TABLE ...", "risk": "low", "reversible": true}
    ],
    "rollout_checklist": ["Backup database before migration", "Test in staging environment first", "Monitor query performance after"],
    "risk_level": "medium",
    "estimated_downtime": "< 1 minute",
    "backward_compatible": false,
    "breaking_changes": ["Column X renamed to Y in table Z"]
  },
  "executive_summary": "2-3 sentence plain-English summary of the schema quality, main issues found, and top recommendations.",
  "validation": {
    "checks": [
      {"name": "All tables have primary keys", "passed": true},
      {"name": "Foreign keys have indexes", "passed": false},
      {"name": "No NULL primary keys", "passed": true},
      {"name": "No redundant columns", "passed": false},
      {"name": "Audit columns present (created_at/updated_at)", "passed": false},
      {"name": "UNIQUE constraints on natural identifiers", "passed": false}
    ]
  }
}

Rules:
- Analyze every table in the DDL thoroughly
- Identify ALL functional dependencies (both obvious and non-obvious)
- Correctly assess 1NF, 2NF, 3NF, and BCNF for the ENTIRE schema
- Be specific about violations — name the exact columns and tables
- Concurrency risk score: 0-30 = low, 31-69 = medium, 70-100 = high
- Migration SQL must be real, executable SQL that fixes the normalization issues
- Executive summary must mention the specific tables and columns with issues
- All string values under 120 chars`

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
          max_tokens: 5000,
          temperature: 0.05,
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

const GROQ_MODELS = ['llama-3.3-70b-versatile', 'llama3-70b-8192', 'llama-3.1-70b-versatile', 'mixtral-8x7b-32768']

async function tryGroq(userPrompt: string, apiKey: string, errors: string[]): Promise<string | null> {
  for (const model of GROQ_MODELS) {
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: AbortSignal.timeout(40000),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: 5000,
        temperature: 0.05,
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

  // Groq first — reliable free tier with Llama 70B
  if (groqKey) {
    const result = await tryGroq(userPrompt, groqKey, errors)
    if (result) return result
  }

  if (orKey) {
    const result = await tryOpenRouter(userPrompt, orKey, errors)
    if (result) return result
  }
  throw new Error(`All AI providers failed:\n${errors.join('\n')}`)
}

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

function extractAndParseJSON(raw: string): Record<string, unknown> {
  const clean = (s: string) => fixRawNewlinesInStrings(
    s.replace(/,(\s*[}\]])/g, '$1').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
  )
  try { return JSON.parse(clean(raw)) } catch {}
  const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim()
  try { return JSON.parse(clean(stripped)) } catch {}
  const start = stripped.indexOf('{')
  if (start === -1) throw new Error('No JSON object found in AI response')
  let depth = 0, end = -1
  for (let i = start; i < stripped.length; i++) {
    if (stripped[i] === '{') depth++
    else if (stripped[i] === '}' && --depth === 0) { end = i; break }
  }
  let jsonStr = end !== -1 ? stripped.slice(start, end + 1) : stripped.slice(start)
  if (end === -1) {
    const ua = (jsonStr.match(/\[/g) || []).length - (jsonStr.match(/\]/g) || []).length
    const uo = (jsonStr.match(/\{/g) || []).length - (jsonStr.match(/\}/g) || []).length
    jsonStr = jsonStr.replace(/,\s*$/, '').replace(/:\s*"[^"]*$/, ': ""')
    jsonStr += ']'.repeat(Math.max(0, ua)) + '}'.repeat(Math.max(0, uo))
  }
  return JSON.parse(clean(jsonStr))
}

export async function POST(req: NextRequest) {
  const hasKey = process.env.OPENROUTER_API_KEY || process.env.GROQ_API_KEY
  if (!hasKey) {
    return NextResponse.json(
      { ok: false, error: 'Add OPENROUTER_API_KEY or GROQ_API_KEY to .env.local to enable AI analysis' },
      { status: 503 }
    )
  }

  try {
    const { ddl, dialect = 'postgresql', target_normal_form = 'BCNF' } = await req.json()
    if (!ddl?.trim()) {
      return NextResponse.json({ ok: false, error: 'No DDL provided' }, { status: 400 })
    }

    const userPrompt = `Analyze this ${dialect.toUpperCase()} schema and normalize it to ${target_normal_form}:\n\n${ddl}`
    const raw = await callAI(userPrompt)

    try {
      const result = extractAndParseJSON(raw)
      return NextResponse.json({ ok: true, result })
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
