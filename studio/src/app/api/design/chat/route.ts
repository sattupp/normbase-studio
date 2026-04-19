import { NextRequest, NextResponse } from 'next/server'

const CHAT_SYSTEM = `You are a senior PostgreSQL database architect refining an existing schema.
Respond ONLY with valid JSON matching this structure exactly:
{"reply":"Brief explanation of what changed and why (2-3 sentences)","updated_ddl":"COMPLETE updated DDL with ALL tables if anything changed, otherwise null","changes":["change 1","change 2"]}

CRITICAL RULES:
1. When adding UNIQUE: add it INLINE on the column line, e.g. email VARCHAR(255) UNIQUE NOT NULL. Do NOT use separate CONSTRAINT lines.
2. When adding a column or constraint, return the ENTIRE DDL for ALL tables — never return partial DDL.
3. Preserve all existing tables, columns, and constraints — only modify what was explicitly asked.
4. Use proper PostgreSQL syntax: BIGSERIAL, VARCHAR(n), TIMESTAMPTZ, DECIMAL(15,4), NOT NULL, UNIQUE.
5. If the user asks to add a table, add it and update FK relationships accordingly.
6. "reply" field: explain the change in plain English, mention which table/column was modified.`

const OR_MODELS = [
  'google/gemma-4-26b-a4b-it:free',
  'google/gemma-4-31b-it:free',
  'meta-llama/llama-3.3-70b-instruct:free',
]

const GROQ_CHAT_MODELS = [
  'llama-3.3-70b-versatile',
  'llama3-70b-8192',
]

export async function POST(req: NextRequest) {
  try {
    const { message, current_ddl, history } = await req.json()
    const orKey = process.env.OPENROUTER_API_KEY
    const groqKey = process.env.GROQ_API_KEY

    if ((!orKey || orKey === 'your_openrouter_key_here') && !groqKey) {
      return NextResponse.json({ reply: 'No API key configured. Add GROQ_API_KEY or OPENROUTER_API_KEY to .env.local', updated_ddl: null }, { status: 503 })
    }

    const messages: { role: string; content: string }[] = [
      { role: 'system', content: CHAT_SYSTEM },
      { role: 'user', content: `Current schema:\n\`\`\`sql\n${current_ddl}\n\`\`\`` },
      { role: 'assistant', content: '{"reply":"Understood. Ready to help.","updated_ddl":null,"changes":[]}' },
    ]
    for (const h of (history || []).slice(-6)) {
      messages.push({ role: h.role === 'assistant' ? 'assistant' : 'user', content: h.content })
    }
    messages.push({ role: 'user', content: message })

    const errors: string[] = []

    const tryProvider = async (url: string, key: string, model: string, label: string) => {
      const res = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(35000),
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}`, 'HTTP-Referer': 'https://normbase.app' },
        body: JSON.stringify({ model, max_tokens: 2048, temperature: 0.2, response_format: { type: 'json_object' }, messages }),
      })
      const data = await res.json()
      if (!res.ok) { errors.push(`[${label}] ${data?.error?.message || res.status}`); return null }
      return data?.choices?.[0]?.message?.content || null
    }

    let content: string | null = null

    // Try Groq first — more reliable free tier
    if (groqKey) {
      for (const model of GROQ_CHAT_MODELS) {
        try {
          content = await tryProvider('https://api.groq.com/openai/v1/chat/completions', groqKey, model, `Groq/${model}`)
          if (content) break
        } catch (e) { errors.push(`[Groq/${model}] ${e instanceof Error ? e.message : String(e)}`) }
      }
    }

    // Fall back to OpenRouter free models
    if (!content && orKey && orKey !== 'your_openrouter_key_here') {
      for (const model of OR_MODELS) {
        try {
          content = await tryProvider('https://openrouter.ai/api/v1/chat/completions', orKey, model, model)
          if (content) break
        } catch (e) { errors.push(`[${model}] ${e instanceof Error ? e.message : String(e)}`) }
      }
    }

    if (!content) {
      return NextResponse.json({ reply: `All providers busy. Try again shortly.\n${errors.join('\n')}`, updated_ddl: null }, { status: 503 })
    }

    try {
      const parsed = JSON.parse(content)
      return NextResponse.json({ reply: parsed.reply || content, updated_ddl: parsed.updated_ddl || null, changes: parsed.changes || [] })
    } catch {
      return NextResponse.json({ reply: content, updated_ddl: null })
    }
  } catch (e) {
    return NextResponse.json({ reply: `Error: ${e instanceof Error ? e.message : String(e)}`, updated_ddl: null }, { status: 500 })
  }
}
