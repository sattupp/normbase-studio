import type { AnalysisResult, GuidedDesignResult } from './types'

export async function analyzeInstant(params: {
  ddl: string
  dialect: string
  target_normal_form: string
  manual_fds?: any[]
}, signal?: AbortSignal): Promise<AnalysisResult> {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ddl: params.ddl, dialect: params.dialect, target_normal_form: params.target_normal_form }),
    signal,
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || `Analysis failed: ${res.status}`)
  }
  const data = await res.json()
  if (!data.ok) throw new Error(data.error || 'Analysis failed')
  return data.result
}

export async function checkHealth(): Promise<boolean> {
  try {
    const res = await fetch('/api/health', { signal: AbortSignal.timeout(3000) })
    const data = await res.json()
    return data.status === 'ok'
  } catch {
    return false
  }
}

export async function guidedDesign(description: string, domain_hint?: string, persona?: string | null): Promise<GuidedDesignResult> {
  const res = await fetch('/api/design/guided', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description, domain_hint, persona }),
  })
  const data = await res.json()
  if (!data.ok) throw new Error(data.error || data.message || 'Design generation failed')
  return data
}

export async function chatDesign(message: string, currentDDL: string, history: any[]): Promise<{ reply: string; updated_ddl?: string }> {
  const res = await fetch('/api/design/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, current_ddl: currentDDL, history }),
  })
  if (!res.ok) throw new Error('Chat request failed')
  return res.json()
}
