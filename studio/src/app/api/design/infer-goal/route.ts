import { NextRequest, NextResponse } from 'next/server'

const SYSTEM = `You are a senior database architect. Given a plain-English description of any software system, generate a structured schema design goal context for an educational database design tool.

Respond ONLY with valid JSON — no markdown fences, no explanation:
{
  "domain": "System name in Title Case (3-5 words)",
  "emoji": "Single emoji representing the domain",
  "expectedTables": [
    {
      "name": "table_name_snake_case",
      "aliases": ["alias1", "alias2", "variant_name"],
      "why": "Why this table exists and what production-critical data it stores (1-2 sentences)",
      "mustHaveCols": ["critical_column1", "critical_column2"]
    }
  ],
  "domainTips": [
    "Specific, actionable PostgreSQL schema tip for THIS exact system (not generic advice)"
  ]
}

RULES — follow strictly:
1. Always include 8-12 tables. Even simple systems need: core entities, junction tables, user/auth table, audit/event log, and domain-specific modules (notifications, payments, admin config, etc.)
2. Every tip must be specific to THIS domain. Reference actual column names, table names, business rules, and concurrency patterns relevant to the described system.
3. Provide 8-10 domainTips covering: unique/natural keys, state machine columns (status ENUM), concurrency hotspots (version INT for optimistic locking, SELECT FOR UPDATE), indexing strategy, business rules enforcement (CHECK constraints), admin features, notification patterns, and data integrity.
4. mustHaveCols should be 1-3 business-critical columns — natural keys (email, code, ref_number), status fields, or constraint-heavy timestamps.
5. aliases should be 2-4 common alternative names a user might type for that table.
6. Think like a senior engineer: what tables would a beginner miss? (audit logs, config tables, role tables, junction tables for M:N, history/snapshot tables)`

const GROQ_MODELS = ['llama-3.3-70b-versatile', 'llama3-70b-8192']
const OR_MODELS = [
  'google/gemma-4-26b-a4b-it:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemma-4-31b-it:free',
]

export async function POST(req: NextRequest) {
  try {
    const { description } = await req.json()
    if (!description?.trim()) {
      return NextResponse.json({ error: 'description is required' }, { status: 400 })
    }

    const groqKey = process.env.GROQ_API_KEY
    const orKey = process.env.OPENROUTER_API_KEY

    if (!groqKey && (!orKey || orKey === 'your_openrouter_key_here')) {
      return NextResponse.json({ error: 'No AI API key configured' }, { status: 503 })
    }

    const messages = [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: `Generate a production-grade schema design goal context for this system: "${description.trim()}"` },
    ]

    const tryProvider = async (url: string, key: string, model: string) => {
      const res = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(30000),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`,
          'HTTP-Referer': 'https://normbase.app',
        },
        body: JSON.stringify({
          model,
          max_tokens: 2048,
          temperature: 0.3,
          response_format: { type: 'json_object' },
          messages,
        }),
      })
      const data = await res.json()
      if (!res.ok) return null
      return data?.choices?.[0]?.message?.content || null
    }

    let content: string | null = null

    if (groqKey) {
      for (const model of GROQ_MODELS) {
        try {
          content = await tryProvider('https://api.groq.com/openai/v1/chat/completions', groqKey, model)
          if (content) break
        } catch { /* try next */ }
      }
    }

    if (!content && orKey && orKey !== 'your_openrouter_key_here') {
      for (const model of OR_MODELS) {
        try {
          content = await tryProvider('https://openrouter.ai/api/v1/chat/completions', orKey, model)
          if (content) break
        } catch { /* try next */ }
      }
    }

    if (!content) {
      return NextResponse.json({ error: 'All AI providers busy — try again shortly' }, { status: 503 })
    }

    const parsed = JSON.parse(content)
    if (!parsed.domain || !Array.isArray(parsed.expectedTables) || !Array.isArray(parsed.domainTips)) {
      return NextResponse.json({ error: 'Invalid AI response structure' }, { status: 500 })
    }

    return NextResponse.json(parsed)
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
