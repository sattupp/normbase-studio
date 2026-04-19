'use client'

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Database, GitBranch, Zap, AlertTriangle, Code2, BookOpen,
  ChevronDown, ChevronUp, MessageSquare, Copy, Check, Table2,
  GraduationCap, Rocket, Building2, TrendingUp
} from 'lucide-react'
import { cn, severityColor, nfBg } from '@/lib/utils'
import type { GuidedDesignResult, DesignEntity, DesignRelationship } from '@/lib/types'
import SchemaWhiteboard from './schema-whiteboard'
import DesignChat from './design-chat'
import LiveIntelligencePanel from './live-intelligence-panel'

export type UserPersona = 'engineer' | 'student' | 'senior' | null

interface GuidedDesignWizardProps {
  result: GuidedDesignResult
  persona?: UserPersona
}

type Tab = 'whiteboard' | 'entities' | 'transactions' | 'hotspots' | 'sql' | 'learn' | 'demo'

/* eslint-disable-next-line */
const TABS: { id: Tab; label: string; icon: React.ComponentType<Record<string, unknown>> }[] = [
  { id: 'whiteboard', label: 'Whiteboard', icon: Database },
  { id: 'entities', label: 'Entities', icon: Database },
  { id: 'transactions', label: 'Transactions', icon: GitBranch },
  { id: 'hotspots', label: 'Hotspots', icon: Zap },
  { id: 'sql', label: 'SQL', icon: Code2 },
  { id: 'learn', label: 'Learn', icon: BookOpen },
  { id: 'demo', label: 'Demo Data', icon: Table2 },
]

function isolationBadge(iso: string) {
  if (iso?.includes('SERIALIZABLE')) return 'bg-red-500/15 text-red-300 border-red-500/30'
  if (iso?.includes('REPEATABLE')) return 'bg-amber-500/15 text-amber-300 border-amber-500/30'
  return 'bg-blue-500/15 text-blue-300 border-blue-500/30'
}

function SeverityDot({ severity }: { severity: string }) {
  const colors: Record<string, string> = {
    critical: 'bg-red-500', high: 'bg-orange-500', medium: 'bg-amber-500', low: 'bg-blue-500',
  }
  return (
    <span className="relative flex h-2.5 w-2.5 shrink-0">
      <span className={cn('animate-ping absolute inline-flex h-full w-full rounded-full opacity-60', colors[severity] || 'bg-blue-500')} />
      <span className={cn('relative inline-flex rounded-full h-2.5 w-2.5', colors[severity] || 'bg-blue-500')} />
    </span>
  )
}

function EntityCard({ entity }: { entity: DesignEntity }) {
  const [open, setOpen] = useState(false)
  const nfLevel = entity.nf_note?.includes('BCNF') ? 'BCNF'
    : entity.nf_note?.includes('3NF') ? '3NF'
    : entity.nf_note?.includes('2NF') ? '2NF'
    : entity.nf_note?.includes('1NF') ? '1NF'
    : 'BCNF'

  const concSeverity = entity.concurrency_note?.toLowerCase().includes('critical') ? 'critical'
    : entity.concurrency_note?.toLowerCase().includes('high') ? 'high'
    : entity.concurrency_note?.toLowerCase().includes('medium') ? 'medium'
    : 'low'

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden transition-all hover:border-indigo-500/30 poster-card">
      <button
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-hover/50 transition-colors text-left"
        onClick={() => setOpen(o => !o)}
      >
        <span className="text-xl">{entity.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm text-text-primary font-mono">{entity.name}</span>
            <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full border', nfBg(nfLevel))}>{nfLevel}</span>
            <SeverityDot severity={concSeverity} />
          </div>
          {entity.description && (
            <p className="text-xs text-text-muted mt-0.5 truncate">{entity.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-text-muted">{entity.columns.length} cols</span>
          {open ? <ChevronUp size={14} className="text-text-muted" /> : <ChevronDown size={14} className="text-text-muted" />}
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3 border-t border-border">
              <div className="mt-3 rounded-lg overflow-hidden border border-border">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-surface text-text-muted">
                      <th className="text-left px-3 py-1.5 font-medium">Column</th>
                      <th className="text-left px-3 py-1.5 font-medium">Type</th>
                      <th className="text-left px-3 py-1.5 font-medium hidden sm:table-cell">Constraints</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {entity.columns.map((col, i) => (
                      <tr key={i} className="hover:bg-hover/50 transition-colors">
                        <td className="px-3 py-1.5 font-mono text-text-primary font-medium">
                          {col.constraints?.toLowerCase().includes('primary key') && <span className="text-amber-400 mr-1">🔑</span>}
                          {col.constraints?.toLowerCase().includes('references') && !col.constraints?.toLowerCase().includes('primary key') && <span className="text-blue-400 mr-1">🔗</span>}
                          {col.name}
                        </td>
                        <td className="px-3 py-1.5 font-mono text-indigo-400">{col.type}</td>
                        <td className="px-3 py-1.5 text-text-muted hidden sm:table-cell">{col.constraints}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="bg-surface rounded-lg p-2.5 border border-border">
                  <p className="text-[10px] text-text-muted uppercase font-semibold mb-1">Normalization</p>
                  <p className="text-xs text-text-secondary">{entity.nf_note}</p>
                </div>
                <div className="bg-surface rounded-lg p-2.5 border border-border">
                  <p className="text-[10px] text-text-muted uppercase font-semibold mb-1">Concurrency</p>
                  <p className="text-xs text-text-secondary">{entity.concurrency_note}</p>
                </div>
                <div className="bg-surface rounded-lg p-2.5 border border-border">
                  <p className="text-[10px] text-text-muted uppercase font-semibold mb-1">Design Tip</p>
                  <p className="text-xs text-text-secondary">{entity.design_tip}</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Demo Data ────────────────────────────────────────────────────────────────

const DEMO_NAMES = ['Alice Johnson', 'Bob Smith', 'Carol White', 'David Brown', 'Eva Martinez']
const DEMO_EMAILS = ['alice@example.com', 'bob@example.com', 'carol@example.com', 'david@example.com', 'eva@example.com']
const DEMO_TITLES = ['Introduction to CS', 'Web Development', 'Data Science', 'Machine Learning', 'System Design']
const DEMO_CITIES = ['Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Hyderabad']
const DEMO_STATUSES = ['active', 'pending', 'completed', 'cancelled', 'processing']
const DEMO_DATES = ['2024-01-15 10:30:00', '2024-02-20 14:15:00', '2024-03-10 09:00:00', '2024-04-05 16:45:00', '2024-05-22 11:20:00']

function generateCellValue(colName: string, colType: string, constraints: string, rowIdx: number, tableIdx: number): string {
  const n = colName.toLowerCase()
  const t = colType.toLowerCase()
  const isPK = constraints?.toLowerCase().includes('primary key')
  const isFK = constraints?.toLowerCase().includes('references')
  if (isPK) return String(tableIdx * 10 + rowIdx + 1)
  if (isFK) return String(rowIdx + 1)
  if (n.includes('email')) return DEMO_EMAILS[rowIdx]
  if (n === 'name' || n.includes('full_name') || n.includes('username')) return DEMO_NAMES[rowIdx]
  if (n.includes('first_name')) return DEMO_NAMES[rowIdx].split(' ')[0]
  if (n.includes('last_name')) return DEMO_NAMES[rowIdx].split(' ')[1]
  if (n.includes('title') || n.includes('course') || n.includes('subject')) return DEMO_TITLES[rowIdx]
  if (n.includes('city') || n.includes('location')) return DEMO_CITIES[rowIdx]
  if (n.includes('status')) return DEMO_STATUSES[rowIdx]
  if (n.includes('phone') || n.includes('mobile')) return `+91-9876${rowIdx}43210`
  if (n.includes('price') || n.includes('amount') || n.includes('total') || n.includes('salary')) return `₹${(rowIdx + 1) * 1499}.00`
  if (n.includes('balance')) return `₹${(rowIdx + 1) * 5000}.00`
  if (n.includes('quantity') || n.includes('stock') || n.includes('count')) return String((rowIdx + 1) * 10)
  if (n.includes('rating') || n.includes('score')) return String((3.5 + rowIdx * 0.3).toFixed(1))
  if (n.includes('description') || n.includes('bio') || n.includes('notes')) return `Sample ${colName} for row ${rowIdx + 1}`
  if (n.includes('address')) return `${rowIdx + 1}2${rowIdx} Main Street, ${DEMO_CITIES[rowIdx]}`
  if (n.includes('url') || n.includes('image') || n.includes('photo')) return `https://example.com/${n}/${rowIdx + 1}.jpg`
  if (n.includes('isbn')) return `978-0-${rowIdx + 1}34-56789-${rowIdx}`
  if (n.includes('version')) return String(rowIdx)
  if (n.includes('created_at') || n.includes('updated_at') || n.includes('date')) return DEMO_DATES[rowIdx]
  if (n.includes('is_') || n.includes('has_') || n.includes('active') || n.includes('verified')) return rowIdx % 2 === 0 ? 'true' : 'false'
  if (t.includes('boolean')) return rowIdx % 2 === 0 ? 'true' : 'false'
  if (t.includes('serial') || t.includes('int')) return String((rowIdx + 1) * 10)
  if (t.includes('decimal') || t.includes('float') || t.includes('numeric')) return `${(rowIdx + 1) * 99}.99`
  if (t.includes('timestamp') || t.includes('date')) return DEMO_DATES[rowIdx]
  return `${colName}_${rowIdx + 1}`
}

function generateDemoData(entities: DesignEntity[]): Record<string, { headers: string[]; rows: string[][] }> {
  const result: Record<string, { headers: string[]; rows: string[][] }> = {}
  entities.forEach((entity, tableIdx) => {
    result[entity.name] = {
      headers: entity.columns.map(c => c.name),
      rows: Array.from({ length: 4 }, (_, rowIdx) =>
        entity.columns.map(c => generateCellValue(c.name, c.type, c.constraints || '', rowIdx, tableIdx))
      ),
    }
  })
  return result
}

function DemoDataView({ entities, relationships }: { entities: DesignEntity[]; relationships: DesignRelationship[] }) {
  const [activeTable, setActiveTable] = useState(entities[0]?.name || '')
  const demoData = generateDemoData(entities)
  const table = demoData[activeTable]
  const entity = entities.find(e => e.name === activeTable)

  const fkCols = new Set(entity?.columns.filter(c => c.constraints?.toLowerCase().includes('references')).map(c => c.name) || [])
  const pkCols = new Set(entity?.columns.filter(c => c.constraints?.toLowerCase().includes('primary key')).map(c => c.name) || [])
  const fkTargets: Record<string, string> = {}
  entity?.columns.forEach(c => {
    const m = c.constraints?.match(/references\s+(\w+)/i)
    if (m) fkTargets[c.name] = m[1]
  })

  // Anomaly detection
  const missingUniqueCols = new Set(
    entity?.columns.filter(c => {
      const n = c.name.toLowerCase()
      const isId = n === 'email' || n === 'username' || n === 'phone' || n === 'slug'
      const noUniq = !c.constraints?.toLowerCase().includes('unique') && !c.constraints?.toLowerCase().includes('primary key')
      return isId && noUniq
    }).map(c => c.name) || []
  )

  const hasAggWithoutVersion = (() => {
    if (!entity) return false
    const agg = entity.columns.some(c => ['balance', 'quantity', 'stock', 'amount'].some(k => c.name.toLowerCase().includes(k)))
    const ver = entity.columns.some(c => c.name.toLowerCase().includes('version'))
    return agg && !ver
  })()

  const aggCols = new Set(
    entity?.columns.filter(c => ['balance', 'quantity', 'stock', 'amount'].some(k => c.name.toLowerCase().includes(k))).map(c => c.name) || []
  )

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <p className="text-sm font-semibold text-text-primary">Live Sample Data</p>
          <p className="text-xs text-text-muted mt-0.5">4 realistic rows per table. Highlighted cells indicate potential production issues.</p>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-text-muted flex-wrap">
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-400/30 border border-amber-400/60 inline-block" /> PK</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-blue-400/30 border border-blue-400/60 inline-block" /> FK</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-400/30 border border-red-400/60 inline-block" /> ⚠ No UNIQUE</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-orange-400/30 border border-orange-400/60 inline-block" /> ⚡ Race risk</span>
        </div>
      </div>

      {/* Table tabs */}
      <div className="flex gap-1.5 flex-wrap">
        {entities.map(e => (
          <button
            key={e.name}
            onClick={() => setActiveTable(e.name)}
            className={cn(
              'px-3 py-1 rounded-lg text-xs font-medium border transition-all',
              activeTable === e.name
                ? 'bg-indigo-500 text-white border-indigo-500 shadow-sm shadow-indigo-500/25'
                : 'bg-surface border-border text-text-secondary hover:text-text-primary hover:border-indigo-500/30'
            )}
          >
            {e.icon} {e.name}
          </button>
        ))}
      </div>

      {/* Anomaly banners */}
      {(missingUniqueCols.size > 0 || hasAggWithoutVersion) && (
        <div className="space-y-2">
          {missingUniqueCols.size > 0 && (
            <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/25 rounded-xl px-3 py-2.5">
              <Zap size={14} className="text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-red-300">Race Condition Detected</p>
                <p className="text-[11px] text-red-200/70 mt-0.5">
                  <span className="font-mono">{Array.from(missingUniqueCols).join(', ')}</span> lacks a UNIQUE constraint. Two simultaneous registrations with the same value will both succeed at the DB level — only application code would catch it, which is not sufficient in production.
                </p>
              </div>
            </div>
          )}
          {hasAggWithoutVersion && (
            <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2.5">
              <Zap size={14} className="text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-amber-300">Lost Update Risk</p>
                <p className="text-[11px] text-amber-200/70 mt-0.5">
                  Highlighted orange columns are aggregates without a <span className="font-mono">version</span> column. Without optimistic locking, concurrent increments/decrements silently overwrite each other.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Relationships */}
      {relationships.filter(r => r.from === activeTable || r.to === activeTable).length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {relationships.filter(r => r.from === activeTable || r.to === activeTable).map((r, i) => (
            <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              {r.from} → {r.to} ({r.type})
            </span>
          ))}
        </div>
      )}

      {/* Data table */}
      {table && (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-surface border-b border-border">
                <th className="px-3 py-2 text-left text-text-muted font-mono text-[10px] w-8">#</th>
                {table.headers.map((h, i) => {
                  const isPK = pkCols.has(h)
                  const isFK = fkCols.has(h)
                  const isAnom = missingUniqueCols.has(h)
                  const isAgg = aggCols.has(h) && hasAggWithoutVersion
                  return (
                    <th key={i} className="px-3 py-2 text-left whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        {isPK && <span className="text-amber-400 text-[10px]">🔑</span>}
                        {isFK && !isPK && <span className="text-blue-400 text-[10px]">🔗</span>}
                        {isAnom && <span title="No UNIQUE — race condition possible" className="text-[10px]">⚠️</span>}
                        {isAgg && <span title="No version col — lost update risk" className="text-[10px]">⚡</span>}
                        <span className={cn('font-semibold',
                          isPK ? 'text-amber-400' : isFK ? 'text-blue-400' :
                          isAnom ? 'text-red-400' : isAgg ? 'text-amber-400' : 'text-text-primary'
                        )}>
                          {h}
                        </span>
                        {isFK && fkTargets[h] && (
                          <span className="text-text-muted font-normal ml-1">→ {fkTargets[h]}</span>
                        )}
                      </div>
                      <div className="text-[9px] text-text-muted font-mono font-normal mt-0.5">
                        {entity?.columns.find(c => c.name === h)?.type}
                      </div>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, ri) => (
                <tr key={ri} className={cn('border-b border-border/50 hover:bg-surface/50 transition-colors', ri % 2 !== 0 ? 'bg-surface/30' : '')}>
                  <td className="px-3 py-2 text-text-muted font-mono text-[10px]">{ri + 1}</td>
                  {row.map((cell, ci) => {
                    const colName = table.headers[ci]
                    const isPK = pkCols.has(colName)
                    const isFK = fkCols.has(colName)
                    const isAnom = missingUniqueCols.has(colName)
                    const isAgg = aggCols.has(colName) && hasAggWithoutVersion
                    return (
                      <td key={ci} className={cn(
                        'px-3 py-2 font-mono whitespace-nowrap',
                        isPK ? 'text-amber-400 bg-amber-400/5' :
                        isFK ? 'text-blue-400 bg-blue-400/5' :
                        isAnom ? 'text-red-400 bg-red-500/8' :
                        isAgg ? 'text-amber-300 bg-amber-500/8' :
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
    </div>
  )
}

// ─── DDL parser for chat updates ─────────────────────────────────────────────

function parseDDLToEntities(ddl: string): { entities: DesignEntity[]; relationships: DesignRelationship[] } {
  const entities: DesignEntity[] = []
  const relationships: DesignRelationship[] = []
  const seen = new Set<string>()
  const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["']?(\w+)["']?\s*\(([^;]+?)\);?/gi
  let match: RegExpExecArray | null

  while ((match = tableRegex.exec(ddl)) !== null) {
    const tableName = match[1]
    const body = match[2]
    if (seen.has(tableName)) continue
    seen.add(tableName)

    const columns: DesignEntity['columns'] = []
    const lines = body.split('\n').map(l => l.trim()).filter(Boolean)

    // First pass: collect table-level UNIQUE constraints so inline parsing can use them
    const tableUniqueSet = new Set<string>()
    for (const line of lines) {
      // Matches: UNIQUE(col), UNIQUE (col), CONSTRAINT name UNIQUE (col)
      const uniMatch = line.match(/(?:CONSTRAINT\s+\w+\s+)?UNIQUE\s*\(\s*(\w+)\s*\)/i)
      if (uniMatch) tableUniqueSet.add(uniMatch[1].toLowerCase())
    }

    for (const line of lines) {
      if (/^(PRIMARY\s+KEY|UNIQUE|CHECK|CONSTRAINT|INDEX)\s*\(/i.test(line)) continue
      if (/^FOREIGN\s+KEY/i.test(line)) {
        const fkMatch = line.match(/FOREIGN\s+KEY\s*\((\w+)\)\s+REFERENCES\s+(\w+)/i)
        if (fkMatch) relationships.push({ from: tableName, to: fkMatch[2], type: '1:N', label: fkMatch[1] })
        continue
      }
      const colMatch = line.match(/^["']?(\w+)["']?\s+(\w+(?:\(\d+(?:,\d+)?\))?)/i)
      if (!colMatch) continue

      const colName = colMatch[1].toLowerCase()
      const colType = colMatch[2].toUpperCase()
      const rest = line.slice(colMatch[0].length).toUpperCase()
      const isPK = rest.includes('PRIMARY KEY') || colName === 'id'
      const isNotNull = rest.includes('NOT NULL') || isPK
      // UNIQUE: either inline on column line OR from table-level UNIQUE(col)
      const isUnique = rest.includes('UNIQUE') || tableUniqueSet.has(colName)
      const refMatch = line.match(/REFERENCES\s+(\w+)/i)
      const isFK = !!refMatch
      if (isFK && refMatch) relationships.push({ from: tableName, to: refMatch[1], type: '1:N', label: colName })

      const constraints = [
        isPK ? 'PRIMARY KEY' : null,
        isFK ? `REFERENCES ${refMatch![1]}` : null,
        isUnique && !isPK ? 'UNIQUE' : null,
        isNotNull && !isPK ? 'NOT NULL' : null,
      ].filter(Boolean).join(', ')

      columns.push({ name: colName, type: colType, constraints, note: '' })
    }

    if (columns.length > 0) {
      entities.push({
        name: tableName, icon: '🗄️', description: '',
        columns,
        nf_note: '✅ BCNF',
        concurrency_note: '🟢 Low risk',
        design_tip: 'Double-click the table header on the whiteboard to rename it.',
      })
    }
  }

  const relSeen = new Set<string>()
  return {
    entities,
    relationships: relationships.filter(r => {
      const key = `${r.from}→${r.to}`
      if (relSeen.has(key)) return false
      relSeen.add(key)
      return true
    }),
  }
}

// ─── Persona Banner ───────────────────────────────────────────────────────────

function PersonaBanner({ persona }: { persona: UserPersona }) {
  return null
  if (!persona) return null
  const config = {
    engineer: { icon: Rocket, label: 'Founding Engineer Mode', desc: 'Hotspots and concurrency risks are your priority — address them before launch.', color: 'indigo' },
    student: { icon: GraduationCap, label: 'Learning Mode', desc: 'Explore the Learn tab to understand every design decision in this schema.', color: 'violet' },
    senior: { icon: Building2, label: 'Senior Audit Mode', desc: 'Schema health, scaling gaps, and before/after comparison are highlighted for you.', color: 'cyan' },
  }
  const { icon: Icon, label, desc, color } = config[persona]
  const colors: Record<string, string> = {
    indigo: 'bg-indigo-500/8 border-indigo-500/25 text-indigo-400',
    violet: 'bg-violet-500/8 border-violet-500/25 text-violet-400',
    cyan: 'bg-cyan-500/8 border-cyan-500/25 text-cyan-400',
  }
  return (
    <div className={cn('flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs', colors[color])}>
      <Icon size={14} className="shrink-0" />
      <div>
        <span className="font-semibold">{label} — </span>
        <span className="opacity-80">{desc}</span>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function GuidedDesignWizard({ result, persona }: GuidedDesignWizardProps) {
  const [activeTab, setActiveTab] = useState<Tab>('whiteboard')
  const [showChat, setShowChat] = useState(false)
  const [currentDDL, setCurrentDDL] = useState(result.generated_ddl || '')
  const [liveEntities, setLiveEntities] = useState<DesignEntity[]>(result.entities || [])
  const [liveRelationships, setLiveRelationships] = useState<DesignRelationship[]>(result.relationships || [])
  const [copied, setCopied] = useState(false)
  const [schemaUpdated, setSchemaUpdated] = useState(false)

  const handleSchemaUpdate = useCallback((newDDL: string) => {
    setCurrentDDL(newDDL)
    const { entities, relationships } = parseDDLToEntities(newDDL)
    if (entities.length > 0) {
      setLiveEntities(entities)
      setLiveRelationships(relationships)
    }
    setSchemaUpdated(true)
    setTimeout(() => setSchemaUpdated(false), 3000)
  }, [])

  const handleEntityRename = useCallback((oldName: string, newName: string) => {
    setLiveEntities(prev => prev.map(e => e.name === oldName ? { ...e, name: newName } : e))
    setLiveRelationships(prev => prev.map(r => ({
      ...r,
      from: r.from === oldName ? newName : r.from,
      to: r.to === oldName ? newName : r.to,
    })))
  }, [])

  const copySQL = async () => {
    await navigator.clipboard.writeText(currentDDL)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Persona-based tab ordering: push relevant tabs to front
  const orderedTabs = persona === 'student'
    ? ['whiteboard', 'learn', 'entities', 'transactions', 'hotspots', 'sql', 'demo'] as Tab[]
    : persona === 'engineer'
    ? ['whiteboard', 'hotspots', 'sql', 'entities', 'transactions', 'learn', 'demo'] as Tab[]
    : persona === 'senior'
    ? ['whiteboard', 'entities', 'hotspots', 'sql', 'transactions', 'learn', 'demo'] as Tab[]
    : TABS.map(t => t.id)

  const sortedTabs = orderedTabs.map(id => TABS.find(t => t.id === id)!).filter(Boolean)

  return (
    <div className="flex flex-col gap-4 relative">
      {/* Domain header */}
      <div className="flex items-center gap-3 bg-card border border-border rounded-xl px-4 py-3">
        <span className="text-3xl">{result.domain_emoji}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-text-primary">{result.domain_label}</h2>
            {schemaUpdated && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-medium animate-pulse">
                ✓ Schema Updated
              </span>
            )}
          </div>
          <p className="text-xs text-text-muted">
            {liveEntities.length} entities · {liveRelationships.length} relationships · {result.transactions?.length ?? 0} transactions
          </p>
        </div>
        <div className="flex items-center gap-2">
          {result.design_warnings?.length > 0 && (
            <div className="flex items-center gap-1 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2 py-1">
              <AlertTriangle size={12} />
              {result.design_warnings?.length ?? 0} warnings
            </div>
          )}
          <button
            onClick={() => setShowChat(s => !s)}
            className={cn(
              'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all',
              showChat
                ? 'bg-indigo-500 text-white border-indigo-500'
                : 'bg-surface border-border text-text-secondary hover:text-text-primary hover:bg-hover'
            )}
          >
            <MessageSquare size={13} />
            Refine Schema
          </button>
        </div>
      </div>

      {/* Persona banner */}
      <PersonaBanner persona={persona ?? null} />

      {/* Tabs */}
      <div className="flex gap-1 bg-surface p-1 rounded-xl border border-border overflow-x-auto">
        {sortedTabs.map(tab => {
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
          {/* ─── Whiteboard (split layout) ─── */}
          {activeTab === 'whiteboard' && (
            liveEntities.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[560px] gap-3 text-center border border-dashed border-border rounded-2xl bg-surface/40">
                <span className="text-4xl">🗄️</span>
                <p className="text-sm font-semibold text-text-primary">No schema generated yet</p>
                <p className="text-xs text-text-muted max-w-xs">The AI returned an empty schema. Try regenerating with a more detailed description, or use the DDL tab to paste your own SQL.</p>
              </div>
            ) : (
              <div className="flex gap-3" style={{ height: 560 }}>
                {/* Schema whiteboard — left 58% */}
                <div className="flex-1 min-w-0" style={{ flex: '0 0 58%' }}>
                  <SchemaWhiteboard
                    designEntities={liveEntities}
                    designRelationships={liveRelationships}
                    onEntityRename={handleEntityRename}
                  />
                </div>
                {/* Intelligence panel — right 42% */}
                <div style={{ flex: '0 0 42%' }} className="min-w-0 overflow-hidden">
                  <LiveIntelligencePanel
                    entities={liveEntities}
                    relationships={liveRelationships}
                    persona={persona}
                  />
                </div>
              </div>
            )
          )}

          {/* ─── Entities ─── */}
          {activeTab === 'entities' && (
            <div className="space-y-2">
              {(result.entities || []).map((entity, i) => (
                <motion.div key={entity.name} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                  <EntityCard entity={entity} />
                </motion.div>
              ))}
            </div>
          )}

          {/* ─── Transactions ─── */}
          {activeTab === 'transactions' && (
            <div className="space-y-4">
              {(result.transactions || []).map((tx, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className="bg-card border border-border rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <h3 className="font-semibold text-sm text-text-primary">{tx.name}</h3>
                      {tx.acid_property && (
                        <p className="text-xs text-text-muted mt-0.5">ACID: <span className="text-indigo-400">{tx.acid_property}</span></p>
                      )}
                    </div>
                    <span className={cn('text-[10px] px-2 py-0.5 rounded-full border font-mono', isolationBadge(tx.isolation))}>
                      {tx.isolation}
                    </span>
                  </div>
                  <ol className="space-y-1.5">
                    {tx.steps.map((step, si) => (
                      <li key={si} className="flex items-start gap-2.5 text-sm">
                        <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {si + 1}
                        </span>
                        <span className="text-text-secondary text-xs leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                  {tx.note && (
                    <div className="bg-surface rounded-lg px-3 py-2 border-l-2 border-indigo-500">
                      <p className="text-xs text-text-secondary">{tx.note}</p>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          )}

          {/* ─── Hotspots ─── */}
          {activeTab === 'hotspots' && (
            <div className="space-y-3">
              {(result.hotspots || []).map((hs, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={cn('bg-card border rounded-xl p-4 space-y-2', severityColor(hs.severity).split(' ').find(c => c.startsWith('border')) || 'border-border')}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <SeverityDot severity={hs.severity} />
                    <span className={cn('text-[10px] px-2 py-0.5 rounded-full border font-semibold uppercase', severityColor(hs.severity))}>
                      {hs.severity}
                    </span>
                    <span className="font-mono text-sm text-text-primary font-semibold">{hs.table}</span>
                    <span className="text-text-muted text-xs">→</span>
                    <span className="font-mono text-sm text-indigo-400">{hs.column}</span>
                  </div>
                  <p className="text-sm text-text-secondary">{hs.reason}</p>
                  <div className="bg-surface rounded-lg px-3 py-2 border border-border">
                    <p className="text-[10px] text-text-muted uppercase font-semibold mb-1">Mitigation</p>
                    <p className="text-xs font-mono text-emerald-400">{hs.mitigation}</p>
                  </div>
                </motion.div>
              ))}

              {result.design_warnings?.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-xs font-semibold text-text-muted uppercase mb-2">Design Warnings</h3>
                  <div className="space-y-2">
                    {(result.design_warnings || []).map((w, i) => (
                      <div key={i} className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-3 space-y-1">
                        <div className="flex items-center gap-2">
                          <AlertTriangle size={12} className="text-amber-400 shrink-0" />
                          <span className="text-xs font-medium text-amber-300">{w.type}</span>
                        </div>
                        <p className="text-xs text-text-secondary pl-4">{w.message}</p>
                        <p className="text-xs text-emerald-400 pl-4">→ {w.suggestion}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ─── SQL ─── */}
          {activeTab === 'sql' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-text-primary">Generated PostgreSQL DDL</h3>
                <button
                  onClick={copySQL}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border bg-surface hover:bg-hover text-text-secondary hover:text-text-primary transition-all"
                >
                  {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                  {copied ? 'Copied!' : 'Copy SQL'}
                </button>
              </div>
              <div className="relative rounded-xl overflow-hidden border border-border">
                <div className="flex items-center gap-2 px-4 py-2 bg-surface border-b border-border">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500/60" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/60" />
                  <span className="ml-2 text-xs text-text-muted font-mono">schema.sql — PostgreSQL</span>
                </div>
                <textarea
                  readOnly
                  value={currentDDL}
                  className="w-full font-mono text-xs bg-canvas text-text-primary p-4 resize-none outline-none leading-relaxed"
                  style={{ minHeight: 420 }}
                />
              </div>
            </div>
          )}

          {/* ─── Demo Data ─── */}
          {activeTab === 'demo' && (
            <DemoDataView entities={liveEntities} relationships={liveRelationships} />
          )}

          {/* ─── Learn ─── */}
          {activeTab === 'learn' && (
            <div className="space-y-4">
              {persona === 'student' && (
                <div className="flex items-center gap-2.5 bg-violet-500/8 border border-violet-500/20 rounded-xl px-4 py-3">
                  <GraduationCap size={15} className="text-violet-400 shrink-0" />
                  <p className="text-xs text-text-secondary">
                    <span className="font-semibold text-violet-300">Student tip:</span> Each concept below is demonstrated by a real table in this schema. Open the Whiteboard tab to see them visually.
                  </p>
                </div>
              )}
              <p className="text-sm text-text-secondary">Concepts demonstrated in this schema design:</p>
              {result.learning_path?.map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className="bg-card border border-border rounded-xl p-4 space-y-3 hover:border-indigo-500/30 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center font-display font-black text-sm shrink-0"
                    style={{
                      background: `linear-gradient(135deg, var(--acc-a)20, var(--acc-b)15)`,
                      border: '1px solid var(--acc-a)30',
                      color: 'var(--acc-a)',
                      boxShadow: '0 2px 12px rgba(200,169,110,0.12)',
                    }}>
                      {i + 1}
                    </div>
                    <h3 className="font-bold text-sm text-text-primary">{item.concept}</h3>
                  </div>
                  <div className="pl-11 space-y-2.5">
                    {/* Simple explanation — plain language analogy */}
                    {item.simple_explanation && (
                      <div className="bg-indigo-500/6 rounded-lg px-3 py-2.5 border border-indigo-500/15">
                        <p className="text-[10px] text-indigo-400 uppercase font-semibold mb-1">💡 Simple Version</p>
                        <p className="text-xs text-text-secondary leading-relaxed">{item.simple_explanation}</p>
                      </div>
                    )}
                    {/* Why it matters */}
                    <div>
                      <p className="text-[10px] text-text-muted uppercase font-semibold mb-1">⚠️ Why It Matters</p>
                      <p className="text-xs text-text-secondary leading-relaxed">{item.why_matters}</p>
                    </div>
                    {/* Schema example */}
                    <div className="bg-surface rounded-lg px-3 py-2.5 border border-border">
                      <p className="text-[10px] text-text-muted uppercase font-semibold mb-1">📋 In This Schema</p>
                      <p className="text-xs font-mono leading-relaxed" style={{ color: 'var(--acc-b)' }}>{item.example}</p>
                    </div>
                    {/* Anti-pattern */}
                    {item.anti_pattern && (
                      <div className="bg-red-500/5 rounded-lg px-3 py-2.5 border border-red-500/18">
                        <p className="text-[10px] text-red-400 uppercase font-semibold mb-1">✗ Anti-Pattern</p>
                        <p className="text-xs text-text-secondary leading-relaxed">{item.anti_pattern}</p>
                      </div>
                    )}
                    {/* Senior key insight */}
                    <div className="bg-emerald-500/5 rounded-lg px-3 py-2.5 border border-emerald-500/18">
                      <p className="text-[10px] text-emerald-500 uppercase font-semibold mb-1">🔑 Senior Insight</p>
                      <p className="text-xs text-text-secondary leading-relaxed">{item.key_insight}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Chat panel */}
      <AnimatePresence>
        {showChat && (
          <DesignChat
            currentDDL={currentDDL}
            onClose={() => setShowChat(false)}
            onSchemaUpdate={handleSchemaUpdate}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
