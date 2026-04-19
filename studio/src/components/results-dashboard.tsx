'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutGrid, BarChart2, Shield, Zap, ArrowUpDown, Bug, Download,
  CheckCircle2, XCircle, AlertCircle, ChevronDown, ChevronUp, Copy, Check
} from 'lucide-react'
import { cn, nfBg, severityColor } from '@/lib/utils'
import type { AnalysisResult } from '@/lib/types'
import SchemaWhiteboard from './schema-whiteboard'

interface ResultsDashboardProps {
  result: AnalysisResult
}

type Tab = 'schema' | 'overview' | 'nf' | 'concurrency' | 'migration' | 'anomalies' | 'export'

const TABS: { id: Tab; label: string; icon: React.ComponentType<any> }[] = [
  { id: 'schema', label: 'Schema View', icon: LayoutGrid },
  { id: 'overview', label: 'Overview', icon: BarChart2 },
  { id: 'nf', label: 'Normal Forms', icon: Shield },
  { id: 'concurrency', label: 'Concurrency', icon: Zap },
  { id: 'migration', label: 'Migration', icon: ArrowUpDown },
  { id: 'anomalies', label: 'Anomalies', icon: Bug },
  { id: 'export', label: 'Export', icon: Download },
]

// ─── Risk gauge (SVG semicircle) ─────────────────────────────────────────────
function RiskGauge({ score }: { score: number }) {
  const clampedScore = Math.min(100, Math.max(0, score))
  const r = 52
  const cx = 70
  const cy = 70
  const circumference = Math.PI * r
  const strokeDashoffset = circumference * (1 - clampedScore / 100)

  const color = clampedScore >= 70 ? '#ef4444' : clampedScore >= 40 ? '#f59e0b' : '#22c55e'
  const label = clampedScore >= 70 ? 'High Risk' : clampedScore >= 40 ? 'Medium Risk' : 'Low Risk'

  return (
    <div className="flex flex-col items-center">
      <svg width={140} height={80} viewBox="0 0 140 80">
        {/* Track */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="var(--border-color)"
          strokeWidth={10}
          strokeLinecap="round"
        />
        {/* Progress */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={color}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: 'stroke-dashoffset 1s ease' }}
        />
      </svg>
      <div className="mt-[-20px] text-center">
        <p className="text-3xl font-bold" style={{ color }}>{clampedScore}</p>
        <p className="text-xs font-medium" style={{ color }}>{label}</p>
      </div>
    </div>
  )
}

// ─── SQL Block ────────────────────────────────────────────────────────────────
function SQLBlock({ code, title }: { code: string; title: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="rounded-xl overflow-hidden border border-border">
      <div className="flex items-center justify-between px-4 py-2 bg-surface border-b border-border">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500/60" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/60" />
          <span className="ml-2 text-xs text-text-muted font-mono">{title}</span>
        </div>
        <button onClick={copy} className="flex items-center gap-1 text-xs text-text-muted hover:text-text-primary transition-colors">
          {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono text-text-primary bg-canvas overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
        {code || '-- No SQL generated'}
      </pre>
    </div>
  )
}

// ─── NF Card ─────────────────────────────────────────────────────────────────
function NFCard({ nf, passes, violations, explanation }: {
  nf: string; passes: boolean; violations: any[]; explanation: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className={cn(
      'rounded-xl border overflow-hidden',
      passes ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'
    )}>
      <button
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-3">
          {passes
            ? <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
            : <XCircle size={18} className="text-red-400 shrink-0" />
          }
          <div className="text-left">
            <p className={cn('font-semibold text-sm', passes ? 'text-emerald-300' : 'text-red-300')}>{nf}</p>
            <p className="text-xs text-text-muted">{passes ? 'Satisfied' : `${violations.length} violation${violations.length !== 1 ? 's' : ''}`}</p>
          </div>
        </div>
        {open ? <ChevronUp size={14} className="text-text-muted" /> : <ChevronDown size={14} className="text-text-muted" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 border-t border-border/50 pt-3 space-y-2">
              <p className="text-xs text-text-secondary">{explanation}</p>
              {violations.length > 0 && (
                <div className="space-y-1.5 mt-2">
                  {violations.slice(0, 5).map((v, i) => (
                    <div key={i} className="bg-surface/60 rounded-lg px-3 py-2 border border-border/50">
                      <p className="text-xs font-semibold text-red-400 mb-0.5">{v.type}</p>
                      <p className="text-xs text-text-secondary">{v.explanation}</p>
                      {v.determinant && (
                        <p className="text-xs font-mono text-text-muted mt-1">
                          {v.determinant?.join(', ')} → {v.dependent}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function ResultsDashboard({ result }: ResultsDashboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>('schema')

  const norm = result.normalization
  const concurrency = result.concurrency
  const migration = result.migration

  const riskCounts = {
    critical: concurrency?.risks?.filter(r => r.severity === 'critical').length ?? 0,
    high: concurrency?.risks?.filter(r => r.severity === 'high').length ?? 0,
    medium: concurrency?.risks?.filter(r => r.severity === 'medium').length ?? 0,
    low: concurrency?.risks?.filter(r => r.severity === 'low').length ?? 0,
  }

  const downloadJSON = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'normbase-analysis.json'
    a.click()
  }

  const downloadSQL = () => {
    const sql = [migration?.up_sql, '\n-- ROLLBACK\n', migration?.down_sql].filter(Boolean).join('\n')
    const blob = new Blob([sql], { type: 'text/sql' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'normbase-migration.sql'
    a.click()
  }

  return (
    <div className="space-y-4">
      {/* Summary bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="Highest NF" value={norm?.highest_normal_form || '—'} sub="Normal Form" color="indigo" />
        <StatCard label="Tables" value={String(result.original_tables?.length ?? 0)} sub={`→ ${norm?.decomposed_tables?.length ?? 0} after decomposition`} color="blue" />
        <StatCard label="Risk Score" value={String(concurrency?.overall_risk_score ?? 0)} sub="Concurrency risk" color={concurrency?.overall_risk_score >= 70 ? 'red' : concurrency?.overall_risk_score >= 40 ? 'amber' : 'green'} />
        <StatCard label="FDs Detected" value={String(norm?.functional_dependencies?.length ?? 0)} sub={`${norm?.candidate_keys?.length ?? 0} candidate keys`} color="purple" />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-surface p-1 rounded-xl border border-border overflow-x-auto">
        {TABS.map(tab => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all',
                activeTab === tab.id
                  ? 'bg-card text-text-primary shadow border border-border'
                  : 'text-text-muted hover:text-text-secondary'
              )}
            >
              <Icon size={13} />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Tab content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.15 }}
        >
          {/* Schema View */}
          {activeTab === 'schema' && (
            <div style={{ height: 520 }}>
              <SchemaWhiteboard
                originalTables={result.original_tables}
                decomposedTables={norm?.decomposed_tables || []}
                normalFormAssessments={norm?.normal_form_assessments || []}
              />
            </div>
          )}

          {/* Overview */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* Executive summary */}
              {result.executive_summary && (
                <div className="bg-card border border-border rounded-xl p-4">
                  <h3 className="text-xs font-semibold text-text-muted uppercase mb-2">Executive Summary</h3>
                  <p className="text-sm text-text-secondary leading-relaxed">{result.executive_summary}</p>
                </div>
              )}

              {/* FDs */}
              <div className="bg-card border border-border rounded-xl p-4">
                <h3 className="text-xs font-semibold text-text-muted uppercase mb-3">Functional Dependencies</h3>
                {norm?.functional_dependencies?.length > 0 ? (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {norm.functional_dependencies.map((fd, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs bg-surface rounded-lg px-3 py-2 border border-border/50">
                        <span className="font-mono text-indigo-400">{fd.determinant.join(', ')}</span>
                        <span className="text-text-muted">→</span>
                        <span className="font-mono text-emerald-400">{fd.dependent.join(', ')}</span>
                        {fd.is_heuristic && (
                          <span className="ml-auto text-[10px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded-full">heuristic</span>
                        )}
                        <span className="text-[10px] text-text-muted">{Math.round(fd.confidence * 100)}%</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-text-muted">No functional dependencies detected</p>
                )}
              </div>

              {/* Candidate keys */}
              <div className="bg-card border border-border rounded-xl p-4">
                <h3 className="text-xs font-semibold text-text-muted uppercase mb-3">Candidate Keys</h3>
                {norm?.candidate_keys?.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {norm.candidate_keys.map((key, i) => (
                      <span key={i} className="font-mono text-xs bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 px-2.5 py-1 rounded-lg">
                        {'{' + key.join(', ') + '}'}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-text-muted">No candidate keys detected</p>
                )}
              </div>

              {/* Validation */}
              {result.validation?.checks?.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-4">
                  <h3 className="text-xs font-semibold text-text-muted uppercase mb-3">Validation Checks</h3>
                  <div className="space-y-1.5">
                    {result.validation.checks.map((c, i) => (
                      <div key={i} className={cn(
                        'flex items-center gap-2 px-3 py-2 rounded-lg border text-xs',
                        c.passed ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-red-500/5 border-red-500/20'
                      )}>
                        {c.passed
                          ? <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                          : <XCircle size={13} className="text-red-400 shrink-0" />
                        }
                        <span className={c.passed ? 'text-emerald-300' : 'text-red-300'}>{c.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Normal Forms */}
          {activeTab === 'nf' && (
            <div className="space-y-3">
              <div className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-3">
                <span className={cn('text-lg font-bold', nfBg(norm?.highest_normal_form || '').split(' ')[1])}>
                  {norm?.highest_normal_form || '—'}
                </span>
                <div>
                  <p className="text-xs font-semibold text-text-primary">Highest Normal Form Achieved</p>
                  <p className="text-xs text-text-muted">
                    Lossless join: {norm?.lossless_join ? '✅ Yes' : '❌ No'}
                  </p>
                </div>
              </div>

              {['1NF', '2NF', '3NF', 'BCNF'].map(nfName => {
                const assessment = norm?.normal_form_assessments?.find(a => a.normal_form === nfName)
                if (!assessment) return (
                  <div key={nfName} className="bg-surface border border-border rounded-xl px-4 py-3">
                    <p className="text-sm text-text-muted">{nfName} — not assessed</p>
                  </div>
                )
                return (
                  <NFCard
                    key={nfName}
                    nf={assessment.normal_form}
                    passes={assessment.passes}
                    violations={assessment.violations}
                    explanation={assessment.explanation}
                  />
                )
              })}
            </div>
          )}

          {/* Concurrency */}
          {activeTab === 'concurrency' && (
            <div className="space-y-4">
              <div className="bg-card border border-border rounded-xl p-4 flex flex-col sm:flex-row items-center gap-6">
                <RiskGauge score={concurrency?.overall_risk_score ?? 0} />
                <div className="flex-1 space-y-2">
                  <p className="text-sm text-text-secondary">{concurrency?.summary || 'No concurrency data available'}</p>
                  <div className="flex flex-wrap gap-2">
                    {(['critical', 'high', 'medium', 'low'] as const).map(s => (
                      <span key={s} className={cn('text-xs px-2.5 py-1 rounded-full border font-medium', severityColor(s))}>
                        {riskCounts[s]} {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {concurrency?.risks?.map((risk, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="bg-card border border-border rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between flex-wrap gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={cn('text-[10px] px-2 py-0.5 rounded-full border font-semibold uppercase', severityColor(risk.severity))}>
                          {risk.severity}
                        </span>
                        <span className="font-mono text-sm font-semibold text-text-primary">{risk.table}.{risk.column}</span>
                      </div>
                      <p className="text-xs text-indigo-400 mt-0.5">{risk.risk_type}</p>
                    </div>
                  </div>
                  <p className="text-sm text-text-secondary">{risk.description}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="bg-surface rounded-lg px-3 py-2 border border-border">
                      <p className="text-[10px] text-text-muted uppercase font-semibold mb-1">Cause</p>
                      <p className="text-xs text-text-secondary">{risk.cause}</p>
                    </div>
                    <div className="bg-surface rounded-lg px-3 py-2 border border-border">
                      <p className="text-[10px] text-text-muted uppercase font-semibold mb-1">Isolation Fix</p>
                      <p className="text-xs text-indigo-400 font-mono">{risk.isolation_level_fix}</p>
                    </div>
                  </div>
                  {risk.example_fix && (
                    <div className="bg-emerald-500/5 rounded-lg px-3 py-2 border border-emerald-500/20">
                      <p className="text-[10px] text-emerald-500 uppercase font-semibold mb-1">Example Fix</p>
                      <p className="text-xs font-mono text-emerald-400">{risk.example_fix}</p>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          )}

          {/* Migration */}
          {activeTab === 'migration' && (
            <div className="space-y-4">
              {/* Meta */}
              <div className="bg-card border border-border rounded-xl p-4 flex flex-wrap gap-4">
                <MetaBadge label="Risk Level" value={migration?.risk_level || '—'} />
                <MetaBadge label="Downtime" value={migration?.estimated_downtime || '—'} />
                <MetaBadge label="Backward Compatible" value={migration?.backward_compatible ? 'Yes' : 'No'} />
                {migration?.breaking_changes?.length ? (
                  <div className="w-full">
                    <p className="text-xs text-text-muted mb-1">Breaking Changes:</p>
                    {migration.breaking_changes.map((c, i) => (
                      <p key={i} className="text-xs text-red-400">• {c}</p>
                    ))}
                  </div>
                ) : null}
              </div>

              {migration?.up_sql && <SQLBlock code={migration.up_sql} title="migration_up.sql" />}
              {migration?.down_sql && <SQLBlock code={migration.down_sql} title="migration_down.sql" />}

              {/* Checklist */}
              {migration?.rollout_checklist?.length ? (
                <div className="bg-card border border-border rounded-xl p-4">
                  <h3 className="text-xs font-semibold text-text-muted uppercase mb-3">Rollout Checklist</h3>
                  <div className="space-y-1.5">
                    {migration.rollout_checklist.map((item, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-text-secondary">
                        <span className="text-emerald-400 shrink-0 mt-0.5">✓</span>
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* Anomalies */}
          {activeTab === 'anomalies' && (
            <div className="space-y-4">
              {/* Anomalies */}
              <div className="bg-card border border-border rounded-xl p-4">
                <h3 className="text-xs font-semibold text-text-muted uppercase mb-3">
                  Anomalies ({result.anomalies?.length ?? 0})
                </h3>
                {result.anomalies?.length > 0 ? (
                  <div className="space-y-2">
                    {result.anomalies.map((a: any, i: number) => (
                      <div key={i} className="bg-surface border border-border rounded-lg px-3 py-2">
                        <p className="text-xs font-semibold text-amber-400">{a.type || a.anomaly_type}</p>
                        <p className="text-xs text-text-secondary mt-0.5">{a.description || a.explanation}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-emerald-400">
                    <CheckCircle2 size={16} />
                    No anomalies detected
                  </div>
                )}
              </div>

              {/* Schema smells */}
              <div className="bg-card border border-border rounded-xl p-4">
                <h3 className="text-xs font-semibold text-text-muted uppercase mb-3">
                  Schema Smells ({result.schema_smells?.length ?? 0})
                </h3>
                {result.schema_smells?.length > 0 ? (
                  <div className="space-y-2">
                    {result.schema_smells.map((s, i) => (
                      <div key={i} className={cn('rounded-lg border px-3 py-2', severityColor(s.severity))}>
                        <div className="flex items-center gap-2">
                          <AlertCircle size={12} className="shrink-0" />
                          <span className="text-xs font-semibold">{s.type}</span>
                          {(s.column || s.columns) && (
                            <span className="font-mono text-[10px] opacity-70">
                              {s.column || s.columns?.join(', ')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs mt-1 opacity-80">{s.description}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-emerald-400">
                    <CheckCircle2 size={16} />
                    No schema smells detected
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Export */}
          {activeTab === 'export' && (
            <div className="space-y-4">
              <p className="text-sm text-text-secondary">Download the complete analysis results for your records or CI/CD pipeline.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ExportCard
                  icon="📦"
                  title="Full Analysis (JSON)"
                  description="Complete machine-readable analysis including all FDs, NF assessments, concurrency risks, and migration scripts."
                  buttonLabel="Download JSON"
                  onClick={downloadJSON}
                  color="indigo"
                />
                <ExportCard
                  icon="🗄️"
                  title="Migration Script (SQL)"
                  description="Complete up/down SQL migration scripts ready to run against your PostgreSQL database."
                  buttonLabel="Download SQL"
                  onClick={downloadSQL}
                  color="emerald"
                />
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

// ─── Helper subcomponents ─────────────────────────────────────────────────────
function StatCard({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  const colors: Record<string, string> = {
    indigo: 'text-indigo-400',
    blue: 'text-blue-400',
    purple: 'text-purple-400',
    red: 'text-red-400',
    amber: 'text-amber-400',
    green: 'text-emerald-400',
  }
  return (
    <div className="bg-card border border-border rounded-xl px-4 py-3 poster-card transition-all hover:scale-[1.02]">
      <p className="text-[9px] font-mono text-text-muted uppercase tracking-[0.2em] mb-1.5">{label}</p>
      <p className={cn('text-2xl font-display font-black', colors[color] || 'text-text-primary')}>{value}</p>
      <p className="text-[10px] text-text-muted mt-0.5 truncate">{sub}</p>
    </div>
  )
}

function MetaBadge({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] text-text-muted uppercase font-semibold">{label}</p>
      <p className="text-sm text-text-primary font-medium">{value}</p>
    </div>
  )
}

function ExportCard({ icon, title, description, buttonLabel, onClick, color }: {
  icon: string; title: string; description: string; buttonLabel: string; onClick: () => void; color: string
}) {
  const btnColors: Record<string, string> = {
    indigo: 'bg-indigo-500 hover:bg-indigo-600',
    emerald: 'bg-emerald-500 hover:bg-emerald-600',
  }
  return (
    <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-3">
      <div className="text-3xl">{icon}</div>
      <div>
        <h3 className="font-semibold text-sm text-text-primary">{title}</h3>
        <p className="text-xs text-text-secondary mt-1 leading-relaxed">{description}</p>
      </div>
      <button
        onClick={onClick}
        className={cn('mt-auto px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors', btnColors[color])}
      >
        {buttonLabel}
      </button>
    </div>
  )
}
