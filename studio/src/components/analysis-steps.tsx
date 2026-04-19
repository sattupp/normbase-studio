'use client'

import { CheckCircle2, Circle, Loader2, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AnalysisStep } from '@/lib/types'

interface AnalysisStepsProps {
  steps: AnalysisStep[]
}

const STEP_ICONS: Record<string, string> = {
  parse: '🔍',
  fds: '🔗',
  nf: '📐',
  decompose: '✂️',
  concurrency: '⚡',
  migration: '🚀',
}

export default function AnalysisSteps({ steps }: AnalysisStepsProps) {
  const doneCount = steps.filter(s => s.status === 'done').length
  const total = steps.length
  const progress = total > 0 ? (doneCount / total) * 100 : 0

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-sm font-semibold text-text-primary">Schema Intelligence Pipeline</h3>
        <span className="text-xs text-text-muted font-mono">{doneCount}/{total}</span>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-surface rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {steps.map((step) => (
          <div
            key={step.id}
            className={cn(
              'flex items-center gap-2 rounded-lg px-3 py-2 border transition-all duration-300',
              step.status === 'done' && 'border-emerald-500/30 bg-emerald-500/5',
              step.status === 'running' && 'border-indigo-500/50 bg-indigo-500/10',
              step.status === 'error' && 'border-red-500/30 bg-red-500/5',
              step.status === 'pending' && 'border-border bg-surface/50',
            )}
          >
            <span className="text-base leading-none">
              {STEP_ICONS[step.id] ?? '⚙️'}
            </span>
            <span className={cn(
              'text-xs font-medium truncate flex-1',
              step.status === 'done' && 'text-emerald-400',
              step.status === 'running' && 'text-indigo-400',
              step.status === 'error' && 'text-red-400',
              step.status === 'pending' && 'text-text-muted',
            )}>
              {step.label}
            </span>
            <span className="shrink-0">
              {step.status === 'done' && <CheckCircle2 size={14} className="text-emerald-400" />}
              {step.status === 'running' && <Loader2 size={14} className="text-indigo-400 animate-spin" />}
              {step.status === 'error' && <XCircle size={14} className="text-red-400" />}
              {step.status === 'pending' && <Circle size={14} className="text-text-muted" />}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
