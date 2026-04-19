'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CheckCircle2, XCircle, AlertTriangle, Brain, Table2,
  ChevronDown, ChevronUp, Sparkles, Shield, TrendingUp,
  Zap, Info
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { DesignEntity, DesignRelationship } from '@/lib/types'

// ─── Types ────────────────────────────────────────────────────────────────────

type CheckStatus = 'good' | 'warn' | 'bad'
type ImpactLevel = 'low' | 'medium' | 'high' | 'critical'

interface SchemaCheck {
  id: string
  status: CheckStatus
  title: string
  detail: string
  entity?: string
  impact?: ImpactLevel
}

// ─── Demo data (duplicated from guided-design-wizard for isolation) ────────────

const DEMO_NAMES = ['Alice Johnson', 'Bob Smith', 'Carol White', 'David Brown', 'Eva Martinez']
const DEMO_EMAILS = ['alice@example.com', 'bob@example.com', 'carol@example.com', 'david@example.com', 'eva@example.com']
const DEMO_TITLES = ['Intro to CS', 'Web Dev Bootcamp', 'Data Science 101', 'ML Fundamentals', 'System Design']
const DEMO_CITIES = ['Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Hyderabad']
const DEMO_STATUSES = ['active', 'pending', 'completed', 'cancelled', 'processing']
const DEMO_DATES = ['2024-01-15', '2024-02-20', '2024-03-10', '2024-04-05', '2024-05-22']

function genCell(name: string, type: string, constraints: string, row: number, tbl: number): string {
  const n = name.toLowerCase()
  const t = type.toLowerCase()
  const isPK = constraints?.toLowerCase().includes('primary key')
  const isFK = constraints?.toLowerCase().includes('references')
  if (isPK) return String(row + 1)
  if (isFK) return String(row + 1)
  if (n.includes('email')) return DEMO_EMAILS[row]
  if (n === 'name' || n.includes('full_name') || n.includes('username')) return DEMO_NAMES[row]
  if (n.includes('first_name')) return DEMO_NAMES[row].split(' ')[0]
  if (n.includes('last_name')) return DEMO_NAMES[row].split(' ')[1]
  if (n.includes('title') || n.includes('course')) return DEMO_TITLES[row]
  if (n.includes('city') || n.includes('location')) return DEMO_CITIES[row]
  if (n.includes('status')) return DEMO_STATUSES[row]
  if (n.includes('phone') || n.includes('mobile')) return `+91-9876${row}43210`
  if (n.includes('price') || n.includes('amount') || n.includes('total')) return `${(row + 1) * 1499}.00`
  if (n.includes('balance')) return `${(row + 1) * 5000}.00`
  if (n.includes('quantity') || n.includes('stock')) return String((row + 1) * 10)
  if (n.includes('rating') || n.includes('score')) return String((3.5 + row * 0.3).toFixed(1))
  if (n.includes('created_at') || n.includes('updated_at') || n.includes('date')) return DEMO_DATES[row]
  if (n.includes('is_') || n.includes('has_') || n.includes('active') || n.includes('verified')) return row % 2 === 0 ? 'true' : 'false'
  if (t.includes('boolean')) return row % 2 === 0 ? 'true' : 'false'
  if (t.includes('int') || t.includes('serial')) return String((row + 1) * 10)
  if (t.includes('decimal') || t.includes('float')) return `${(row + 1) * 99}.99`
  return `${name}_${row + 1}`
}

function buildDemoRows(entity: DesignEntity, tableIdx: number) {
  return Array.from({ length: 4 }, (_, row) =>
    entity.columns.map(c => genCell(c.name, c.type, c.constraints || '', row, tableIdx))
  )
}

// ─── Schema Intelligence Engine ────────────────────────────────────────────────

function computeHealth(entities: DesignEntity[], relationships: DesignRelationship[]) {
  const checks: SchemaCheck[] = []
  let deductions = 0

  for (const entity of entities) {
    const hasPK = entity.columns.some(c => c.constraints?.toLowerCase().includes('primary key'))
    if (!hasPK) {
      checks.push({ id: `pk-${entity.name}`, status: 'bad', title: `${entity.name} — No Primary Key`, detail: 'Cannot uniquely identify rows. Updates and deletes are ambiguous and dangerous in production.', entity: entity.name, impact: 'critical' })
      deductions += 20
    } else {
      checks.push({ id: `pk-${entity.name}`, status: 'good', title: `${entity.name} — Primary Key defined`, detail: 'Rows are uniquely identifiable. Referential integrity can be enforced at the DB level.', entity: entity.name })
    }

    const nfLevel = entity.nf_note?.includes('BCNF') ? 'BCNF'
      : entity.nf_note?.includes('3NF') ? '3NF'
      : entity.nf_note?.includes('2NF') ? '2NF'
      : entity.nf_note?.includes('1NF') ? '1NF'
      : 'BCNF'

    if (nfLevel === 'BCNF' || nfLevel === '3NF') {
      checks.push({ id: `nf-${entity.name}`, status: 'good', title: `${entity.name} — ${nfLevel} compliant`, detail: 'No data redundancy. Every non-key attribute is fully determined by the primary key alone.', entity: entity.name })
    } else if (nfLevel === '2NF') {
      checks.push({ id: `nf-${entity.name}`, status: 'warn', title: `${entity.name} — Only in 2NF`, detail: 'Partial functional dependencies exist. Inserting one logical fact requires inserting unrelated data.', entity: entity.name, impact: 'medium' })
      deductions += 10
    } else {
      checks.push({ id: `nf-${entity.name}`, status: 'bad', title: `${entity.name} — Below 2NF`, detail: 'Update, insertion, and deletion anomalies are guaranteed. Normalize this table immediately.', entity: entity.name, impact: 'high' })
      deductions += 15
    }

    const hasCreatedAt = entity.columns.some(c => c.name.toLowerCase().includes('created_at'))
    const hasUpdatedAt = entity.columns.some(c => c.name.toLowerCase().includes('updated_at'))
    if (!hasCreatedAt || !hasUpdatedAt) {
      checks.push({ id: `audit-${entity.name}`, status: 'warn', title: `${entity.name} — Missing audit columns`, detail: 'Production tables need created_at and updated_at for debugging, compliance, and event sourcing.', entity: entity.name, impact: 'medium' })
      deductions += 5
    } else {
      checks.push({ id: `audit-${entity.name}`, status: 'good', title: `${entity.name} — Audit columns present`, detail: 'created_at / updated_at enables temporal queries, change auditing, and incident debugging.', entity: entity.name })
    }

    const AGGREGATE_KEYWORDS = ['balance', 'quantity', 'stock', 'amount', 'count', 'total', 'inventory']
    const hasAgg = entity.columns.some(c => AGGREGATE_KEYWORDS.some(k => c.name.toLowerCase().includes(k)))
    const hasVersion = entity.columns.some(c => c.name.toLowerCase().includes('version') || c.name.toLowerCase().includes('etag'))
    if (hasAgg && !hasVersion) {
      checks.push({ id: `lock-${entity.name}`, status: 'bad', title: `${entity.name} — Race condition risk`, detail: 'Aggregate column without a version/etag. Two concurrent transactions will overwrite each other — classic lost update.', entity: entity.name, impact: 'critical' })
      deductions += 15
    } else if (hasAgg && hasVersion) {
      checks.push({ id: `lock-${entity.name}`, status: 'good', title: `${entity.name} — Optimistic locking ready`, detail: 'Version column prevents concurrent lost updates. Use WHERE version = $current in UPDATE queries.', entity: entity.name })
    }

    const IDENTIFIER_COLS = ['email', 'username', 'phone', 'slug', 'sku', 'code']
    for (const col of entity.columns) {
      if (IDENTIFIER_COLS.includes(col.name.toLowerCase())) {
        const hasUnique = col.constraints?.toLowerCase().includes('unique') || col.constraints?.toLowerCase().includes('primary key')
        if (!hasUnique) {
          checks.push({ id: `uniq-${entity.name}-${col.name}`, status: 'bad', title: `${entity.name}.${col.name} — No UNIQUE constraint`, detail: `Under concurrent inserts, two rows with the same ${col.name} can be created. Application-level checks are insufficient.`, entity: entity.name, impact: 'critical' })
          deductions += 10
        }
      }
    }
  }

  if (entities.length > 1 && relationships.length === 0) {
    checks.push({ id: 'fk-missing', status: 'warn', title: 'No FK relationships defined', detail: 'Tables are logically isolated. Without FK constraints, orphaned rows accumulate silently over time.', impact: 'medium' })
    deductions += 10
  } else if (relationships.length > 0) {
    checks.push({ id: 'fk-good', status: 'good', title: `${relationships.length} FK relationship${relationships.length > 1 ? 's' : ''} with referential integrity`, detail: 'The database prevents orphaned records. FK constraints guarantee data consistency at the storage layer.' })
  }

  return {
    score: Math.max(0, Math.min(100, 100 - deductions)),
    checks,
    good: checks.filter(c => c.status === 'good').length,
    warn: checks.filter(c => c.status === 'warn').length,
    bad: checks.filter(c => c.status === 'bad').length,
  }
}

// ─── Health Score Ring ────────────────────────────────────────────────────────

function HealthRing({ score }: { score: number }) {
  const r = 28, circ = 2 * Math.PI * r
  const dash = (score / 100) * circ
  const color = score >= 80 ? '#10b981' : score >= 55 ? '#f59e0b' : '#ef4444'
  const label = score >= 80 ? 'Excellent' : score >= 55 ? 'Needs Work' : 'Critical Issues'

  return (
    <div className="flex items-center gap-3">
      <div className="relative w-16 h-16 shrink-0">
        <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90">
          <circle cx="32" cy="32" r={r} fill="none" stroke="var(--border-color)" strokeWidth="4" />
          <circle cx="32" cy="32" r={r} fill="none" stroke={color} strokeWidth="4"
            strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
            style={{ transition: 'stroke-dasharray 0.8s ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold" style={{ color }}>{score}</span>
        </div>
      </div>
      <div>
        <p className="text-sm font-bold text-text-primary">Schema Health</p>
        <p className="text-xs font-medium" style={{ color }}>{label}</p>
      </div>
    </div>
  )
}

// ─── Check Item ───────────────────────────────────────────────────────────────

function CheckItem({ check }: { check: SchemaCheck }) {
  const [open, setOpen] = useState(false)

  const icons = {
    good: <CheckCircle2 size={13} className="text-emerald-400 shrink-0 mt-0.5" />,
    warn: <AlertTriangle size={13} className="text-amber-400 shrink-0 mt-0.5" />,
    bad: <XCircle size={13} className="text-red-400 shrink-0 mt-0.5" />,
  }

  const impactColors: Record<string, string> = {
    critical: 'text-red-400 bg-red-500/10 border-red-500/20',
    high: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
    medium: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    low: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  }

  return (
    <div className={cn(
      'rounded-lg border transition-all',
      check.status === 'bad' ? 'border-red-500/20 bg-red-500/5'
      : check.status === 'warn' ? 'border-amber-500/20 bg-amber-500/5'
      : 'border-emerald-500/10 bg-emerald-500/5'
    )}>
      <button
        className="w-full flex items-start gap-2 px-3 py-2 text-left"
        onClick={() => setOpen(o => !o)}
      >
        {icons[check.status]}
        <span className="flex-1 text-[11px] text-text-secondary leading-snug font-medium">{check.title}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          {check.impact && (
            <span className={cn('text-[9px] px-1.5 py-0.5 rounded-full border font-bold uppercase', impactColors[check.impact])}>
              {check.impact}
            </span>
          )}
          {open ? <ChevronUp size={11} className="text-text-muted" /> : <ChevronDown size={11} className="text-text-muted" />}
        </div>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-2.5 pl-8">
              <p className="text-[11px] text-text-muted leading-relaxed">{check.detail}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Live Data View ───────────────────────────────────────────────────────────

function LiveDataView({ entities, relationships }: { entities: DesignEntity[]; relationships: DesignRelationship[] }) {
  const [active, setActive] = useState(entities[0]?.name || '')
  const entity = entities.find(e => e.name === active)
  const tableIdx = entities.findIndex(e => e.name === active)

  const rows = useMemo(() => entity ? buildDemoRows(entity, tableIdx) : [], [entity, tableIdx])

  const pkCols = new Set(entity?.columns.filter(c => c.constraints?.toLowerCase().includes('primary key')).map(c => c.name) || [])
  const fkCols = new Set(entity?.columns.filter(c => c.constraints?.toLowerCase().includes('references')).map(c => c.name) || [])

  // Anomaly highlights: check for missing UNIQUE on email/username in same entity
  const anomalyCols = new Set(
    entity?.columns.filter(c => {
      const idn = ['email', 'username', 'phone', 'slug'].includes(c.name.toLowerCase())
      const noUnique = !c.constraints?.toLowerCase().includes('unique') && !c.constraints?.toLowerCase().includes('primary key')
      return idn && noUnique
    }).map(c => c.name) || []
  )

  const aggWithoutVersion = useMemo(() => {
    if (!entity) return false
    const hasAgg = entity.columns.some(c => ['balance', 'quantity', 'stock', 'amount'].some(k => c.name.toLowerCase().includes(k)))
    const hasVer = entity.columns.some(c => c.name.toLowerCase().includes('version'))
    return hasAgg && !hasVer
  }, [entity])

  const aggCols = new Set(
    entity?.columns.filter(c => ['balance', 'quantity', 'stock', 'amount'].some(k => c.name.toLowerCase().includes(k))).map(c => c.name) || []
  )

  // Build a sample INSERT for the first row
  const insertSQL = useMemo(() => {
    if (!entity || rows.length === 0) return ''
    const cols = entity.columns.map(c => c.name).join(', ')
    const vals = rows[0].map((v, i) => {
      const t = entity.columns[i]?.type?.toLowerCase() || ''
      const isNum = t.includes('int') || t.includes('serial') || t.includes('decimal') || t.includes('float') || t.includes('numeric') || t.includes('boolean')
      return isNum ? v : `'${v}'`
    }).join(', ')
    return `INSERT INTO ${entity.name}\n  (${cols})\nVALUES\n  (${vals});`
  }, [entity, rows])

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Entity tabs */}
      <div className="flex gap-1 flex-wrap">
        {entities.map(e => (
          <button
            key={e.name}
            onClick={() => setActive(e.name)}
            className={cn(
              'px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all',
              active === e.name
                ? 'bg-indigo-500 text-white border-indigo-500 shadow-sm shadow-indigo-500/25'
                : 'bg-surface border-border text-text-muted hover:text-text-primary hover:border-indigo-500/30'
            )}
          >
            {e.icon} {e.name}
          </button>
        ))}
      </div>

      {/* Anomaly banners */}
      {anomalyCols.size > 0 && (
        <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/25 rounded-lg px-3 py-2">
          <XCircle size={13} className="text-red-400 shrink-0 mt-0.5" />
          <p className="text-[11px] text-red-300 leading-snug">
            <span className="font-semibold">Race condition:</span> {Array.from(anomalyCols).join(', ')} has no UNIQUE constraint — two concurrent inserts can register the same value.
          </p>
        </div>
      )}
      {aggWithoutVersion && (
        <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
          <Zap size={13} className="text-amber-400 shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-300 leading-snug">
            <span className="font-semibold">Lost update risk:</span> Concurrent writes to highlighted columns will overwrite each other without a version/etag column.
          </p>
        </div>
      )}

      {/* Data table */}
      {entity && rows.length > 0 && (
        <div className="overflow-auto rounded-lg border border-border flex-1 min-h-0">
          <table className="w-full text-[10px] border-collapse min-w-max">
            <thead>
              <tr className="bg-surface border-b border-border sticky top-0">
                <th className="px-2 py-1.5 text-left text-text-muted font-mono w-6">#</th>
                {entity.columns.map((col, ci) => {
                  const isPK = pkCols.has(col.name)
                  const isFK = fkCols.has(col.name)
                  const isAnom = anomalyCols.has(col.name)
                  const isAgg = aggCols.has(col.name)
                  return (
                    <th key={ci} className="px-2 py-1.5 text-left whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        {isPK && <span className="text-amber-400">🔑</span>}
                        {isFK && !isPK && <span className="text-blue-400">🔗</span>}
                        {isAnom && <span title="Missing UNIQUE — race condition risk">⚠️</span>}
                        {isAgg && aggWithoutVersion && <span title="No version column — lost update risk">⚡</span>}
                        <span className={cn('font-semibold',
                          isPK ? 'text-amber-400' : isFK ? 'text-blue-400' :
                          isAnom ? 'text-red-400' : isAgg && aggWithoutVersion ? 'text-amber-400' : 'text-text-primary'
                        )}>
                          {col.name}
                        </span>
                      </div>
                      <div className="text-[9px] text-text-muted font-mono font-normal">{col.type}</div>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri} className={cn('border-b border-border/50 hover:bg-surface/60 transition-colors', ri % 2 !== 0 && 'bg-surface/25')}>
                  <td className="px-2 py-1.5 text-text-muted font-mono">{ri + 1}</td>
                  {row.map((cell, ci) => {
                    const colName = entity.columns[ci]?.name || ''
                    const isPK = pkCols.has(colName)
                    const isFK = fkCols.has(colName)
                    const isAnom = anomalyCols.has(colName)
                    const isAgg = aggCols.has(colName)
                    return (
                      <td key={ci} className={cn(
                        'px-2 py-1.5 font-mono whitespace-nowrap',
                        isPK ? 'text-amber-400 bg-amber-400/5' :
                        isFK ? 'text-blue-400 bg-blue-400/5' :
                        isAnom ? 'text-red-400 bg-red-400/5' :
                        isAgg && aggWithoutVersion ? 'text-amber-300 bg-amber-500/8' :
                        'text-text-secondary'
                      )}>
                        {cell}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* INSERT SQL preview */}
      {insertSQL && (
        <div className="rounded-lg border border-border bg-surface overflow-hidden shrink-0">
          <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border bg-canvas/50">
            <div className="flex gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500/60" />
              <span className="w-2 h-2 rounded-full bg-amber-500/60" />
              <span className="w-2 h-2 rounded-full bg-emerald-500/60" />
            </div>
            <span className="text-[10px] text-text-muted font-mono">sample INSERT</span>
          </div>
          <pre className="px-3 py-2 text-[10px] font-mono text-emerald-400 leading-relaxed overflow-x-auto">{insertSQL}</pre>
        </div>
      )}
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

type PanelTab = 'intelligence' | 'data'

interface LiveIntelligencePanelProps {
  entities: DesignEntity[]
  relationships: DesignRelationship[]
  persona?: 'engineer' | 'student' | 'senior' | null
}

export default function LiveIntelligencePanel({ entities, relationships, persona }: LiveIntelligencePanelProps) {
  const [tab, setTab] = useState<PanelTab>('intelligence')
  const [filter, setFilter] = useState<CheckStatus | 'all'>('all')

  const { score, checks, good, warn, bad } = useMemo(
    () => computeHealth(entities, relationships),
    [entities, relationships]
  )

  const filtered = filter === 'all' ? checks : checks.filter(c => c.status === filter)

  const personaHint = persona === 'student'
    ? 'Every issue below teaches you a real production database concept.'
    : persona === 'engineer'
    ? 'These are production blockers. Fix critical issues before going live.'
    : persona === 'senior'
    ? 'Comparing against production best practices. Each item affects scaling and reliability.'
    : 'Real-time analysis of your schema design choices.'

  return (
    <div className="flex flex-col h-full bg-card border border-border rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-border bg-surface/50 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-indigo-500/20 flex items-center justify-center">
            <Brain size={11} className="text-indigo-400" />
          </div>
          <span className="text-xs font-bold text-text-primary">Schema Intelligence</span>
          <span className="ml-auto flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] text-text-muted">Live</span>
          </span>
        </div>
        <p className="text-[10px] text-text-muted mt-1 leading-snug">{personaHint}</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-0.5 p-1.5 border-b border-border bg-surface/30 shrink-0">
        {([
          { id: 'intelligence' as PanelTab, icon: Sparkles, label: 'Analysis' },
          { id: 'data' as PanelTab, icon: Table2, label: 'Live Data' },
        ] as const).map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[11px] font-medium transition-all',
              tab === id ? 'bg-card text-text-primary shadow-sm border border-border' : 'text-text-muted hover:text-text-secondary'
            )}
          >
            <Icon size={11} />
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {tab === 'intelligence' && (
            <motion.div
              key="intel"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
              className="h-full flex flex-col p-3 gap-3 overflow-y-auto"
            >
              {/* Health ring + summary */}
              <div className="flex items-center justify-between">
                <HealthRing score={score} />
                <div className="flex flex-col gap-1 items-end">
                  {[
                    { count: good, color: 'text-emerald-400', icon: CheckCircle2, label: 'correct' },
                    { count: warn, color: 'text-amber-400', icon: AlertTriangle, label: 'warnings' },
                    { count: bad, color: 'text-red-400', icon: XCircle, label: 'critical' },
                  ].map(({ count, color, icon: Icon, label }) => (
                    <div key={label} className="flex items-center gap-1.5">
                      <Icon size={11} className={color} />
                      <span className={cn('text-[11px] font-bold', color)}>{count}</span>
                      <span className="text-[10px] text-text-muted">{label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Filter bar */}
              <div className="flex gap-1">
                {([
                  { id: 'all', label: 'All', count: checks.length },
                  { id: 'bad', label: 'Critical', count: bad },
                  { id: 'warn', label: 'Warn', count: warn },
                  { id: 'good', label: 'Good', count: good },
                ] as const).map(({ id, label, count }) => (
                  <button
                    key={id}
                    onClick={() => setFilter(id)}
                    className={cn(
                      'flex-1 py-1 rounded-md text-[10px] font-medium border transition-all',
                      filter === id
                        ? id === 'bad' ? 'bg-red-500/20 text-red-300 border-red-500/30'
                          : id === 'warn' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                          : id === 'good' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                          : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                        : 'border-border text-text-muted hover:text-text-secondary bg-surface'
                    )}
                  >
                    {label} ({count})
                  </button>
                ))}
              </div>

              {/* Checks list */}
              <div className="flex flex-col gap-1.5 pb-2">
                {filtered.length === 0 ? (
                  <div className="text-center py-6 text-[11px] text-text-muted">No issues in this category.</div>
                ) : (
                  filtered.map(check => <CheckItem key={check.id} check={check} />)
                )}
              </div>
            </motion.div>
          )}

          {tab === 'data' && (
            <motion.div
              key="data"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
              className="h-full p-3 flex flex-col gap-2 overflow-hidden"
            >
              <LiveDataView entities={entities} relationships={relationships} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
