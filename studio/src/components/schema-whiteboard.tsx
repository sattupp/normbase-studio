'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  Handle,
  Position,
  type NodeProps,
  type Connection,
  type Node,
  type Edge,
  BackgroundVariant,
  MarkerType,
} from '@xyflow/react'
import dagre from 'dagre'
import { cn, nfBg } from '@/lib/utils'
import type { OriginalTable, DecomposedTable, NormalFormResult, DesignEntity, DesignRelationship } from '@/lib/types'

// ─── NF border colors ────────────────────────────────────────────────────────
function nfBorderColor(nf: string) {
  if (nf === 'BCNF') return '#10b981'
  if (nf === '3NF') return '#3b82f6'
  if (nf === '2NF') return '#f59e0b'
  if (nf === '1NF') return '#f97316'
  return '#ef4444'
}

// ─── Custom TableNode ─────────────────────────────────────────────────────────
interface TableNodeData {
  label: string
  columns: Array<{ name: string; type: string; isPK?: boolean; isFK?: boolean }>
  nf: string
  onRename?: (id: string, newName: string) => void
  nodeId: string
}

function TableNode({ data, id }: NodeProps) {
  const d = data as unknown as TableNodeData
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(d.label)
  const borderColor = nfBorderColor(d.nf)

  const commitRename = () => {
    setEditing(false)
    if (draft.trim() && draft !== d.label && d.onRename) {
      d.onRename(id, draft.trim())
    }
  }

  return (
    <div
      className="rounded-xl overflow-hidden shadow-lg min-w-[180px] max-w-[240px]"
      style={{ border: `2px solid ${borderColor}`, background: 'var(--card)' }}
    >
      <Handle type="target" position={Position.Top} style={{ background: borderColor, width: 8, height: 8 }} />

      {/* Header */}
      <div
        className="px-3 py-2 flex items-center justify-between gap-2"
        style={{ background: `${borderColor}22` }}
        onDoubleClick={() => setEditing(true)}
      >
        {editing ? (
          <input
            autoFocus
            className="bg-transparent border-b border-current text-xs font-bold text-text-primary outline-none w-full"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setEditing(false) }}
          />
        ) : (
          <span className="text-xs font-bold truncate" style={{ color: borderColor }}>
            {d.label}
          </span>
        )}
        <span className={cn('text-[9px] px-1.5 py-0.5 rounded-full border font-mono shrink-0', nfBg(d.nf))}>
          {d.nf}
        </span>
      </div>

      {/* Columns */}
      <div className="divide-y divide-border/40">
        {d.columns.slice(0, 10).map((col, i) => (
          <div key={i} className="px-3 py-1 flex items-center gap-1.5 text-[11px]">
            {col.isPK && <span title="Primary Key" className="text-amber-400 text-[10px]">🔑</span>}
            {col.isFK && !col.isPK && <span title="Foreign Key" className="text-blue-400 text-[10px]">🔗</span>}
            {!col.isPK && !col.isFK && <span className="w-3" />}
            <span className="text-text-primary font-medium truncate flex-1">{col.name}</span>
            <span className="text-text-muted font-mono text-[9px] shrink-0">{col.type}</span>
          </div>
        ))}
        {d.columns.length > 10 && (
          <div className="px-3 py-1 text-[10px] text-text-muted italic">
            +{d.columns.length - 10} more columns
          </div>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} style={{ background: borderColor, width: 8, height: 8 }} />
    </div>
  )
}

const nodeTypes = { tableNode: TableNode }

// ─── Auto-layout with dagre ───────────────────────────────────────────────────
function layoutNodes(nodes: Node[], edges: Edge[]): Node[] {
  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: 'LR', nodesep: 60, ranksep: 100 })

  nodes.forEach(n => g.setNode(n.id, { width: 220, height: Math.max(120, 60 + (n.data as any).columns?.length * 22) }))
  edges.forEach(e => g.setEdge(e.source, e.target))

  dagre.layout(g)

  return nodes.map(n => {
    const pos = g.node(n.id)
    return { ...n, position: { x: pos.x - 110, y: pos.y - 60 } }
  })
}

// ─── Build nodes/edges from OriginalTable[] ───────────────────────────────────
function buildFromOriginal(
  tables: OriginalTable[],
  assessments: NormalFormResult[],
  onRename?: (id: string, name: string) => void
): { nodes: Node[]; edges: Edge[] } {
  const nfMap: Record<string, string> = {}
  assessments.forEach(a => { if (a.passes) nfMap['_last'] = a.normal_form })

  const nodes: Node[] = tables.map((t, i) => ({
    id: `orig_${t.name}`,
    type: 'tableNode',
    position: { x: i * 280, y: 0 },
    data: {
      label: t.name,
      nf: t.highest_normal_form || '<1NF',
      nodeId: `orig_${t.name}`,
      onRename,
      columns: (t.columns || []).map(c => ({
        name: c.name,
        type: c.type,
        isPK: c.is_pk,
        isFK: c.is_fk,
      })),
    },
  }))

  const edges: Edge[] = []
  tables.forEach(t => {
    (t.columns || []).forEach(c => {
      if (c.is_fk && c.referenced_table) {
        const targetId = `orig_${c.referenced_table}`
        if (nodes.find(n => n.id === targetId)) {
          edges.push({
            id: `e_${t.name}_${c.name}_${c.referenced_table}`,
            source: `orig_${t.name}`,
            target: targetId,
            label: '1:N',
            animated: false,
            style: { stroke: '#6366f1', strokeWidth: 1.5 },
            labelStyle: { fill: '#a0a0b8', fontSize: 10 },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
          })
        }
      }
    })
  })

  return { nodes: layoutNodes(nodes, edges), edges }
}

// ─── Build nodes/edges from DecomposedTable[] ────────────────────────────────
function buildFromDecomposed(
  tables: DecomposedTable[],
  onRename?: (id: string, name: string) => void
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = tables.map((t, i) => ({
    id: `dec_${t.name}`,
    type: 'tableNode',
    position: { x: i * 280, y: 0 },
    data: {
      label: t.name,
      nf: t.normal_form || 'BCNF',
      nodeId: `dec_${t.name}`,
      onRename,
      columns: (t.attributes || []).map((a, ai) => ({
        name: a,
        type: 'attr',
        isPK: t.candidate_keys?.[0]?.includes(a) ?? ai === 0,
        isFK: false,
      })),
    },
  }))

  const edges: Edge[] = []
  // Connect tables that share attributes (likely FK relationships)
  const seen = new Set<string>()
  tables.forEach(t => {
    (t.attributes || []).forEach(attr => {
      if (attr.endsWith('_id') || attr.endsWith('Id')) {
        tables.forEach(other => {
          if (other.name === t.name) return
          const key = [t.name, other.name].sort().join('--')
          if (!seen.has(key) && other.attributes.includes(attr)) {
            seen.add(key)
            edges.push({
              id: `de_${t.name}_${other.name}`,
              source: `dec_${t.name}`,
              target: `dec_${other.name}`,
              label: '1:N',
              animated: false,
              style: { stroke: '#10b981', strokeWidth: 1.5 },
              labelStyle: { fill: '#a0a0b8', fontSize: 10 },
              markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981' },
            })
          }
        })
      }
    })
  })

  return { nodes: layoutNodes(nodes, edges), edges }
}

// ─── Build nodes/edges from DesignEntity[] + DesignRelationship[] ────────────
function buildFromDesign(
  entities: DesignEntity[],
  relationships: DesignRelationship[],
  onRename?: (id: string, name: string) => void
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = entities.map((e, i) => ({
    id: `ent_${e.name}`,
    type: 'tableNode',
    position: { x: i * 280, y: 0 },
    data: {
      label: e.name,
      nf: e.nf_note?.includes('BCNF') ? 'BCNF' : e.nf_note?.includes('3NF') ? '3NF' : e.nf_note?.includes('2NF') ? '2NF' : 'BCNF',
      nodeId: `ent_${e.name}`,
      onRename,
      columns: (e.columns || []).map(c => ({
        name: c.name,
        type: c.type,
        isPK: c.constraints?.toLowerCase().includes('primary key') ?? false,
        isFK: c.constraints?.toLowerCase().includes('references') ?? false,
      })),
    },
  }))

  const edges: Edge[] = relationships.map((r, i) => ({
    id: `rel_${i}`,
    source: `ent_${r.from}`,
    target: `ent_${r.to}`,
    label: r.type,
    animated: r.type === 'N:M',
    style: { stroke: '#6366f1', strokeWidth: 1.5 },
    labelStyle: { fill: '#a0a0b8', fontSize: 10 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
  }))

  const validEdges = edges.filter(e =>
    nodes.find(n => n.id === e.source) && nodes.find(n => n.id === e.target)
  )

  return { nodes: layoutNodes(nodes, validEdges), edges: validEdges }
}

// ─── Main component ───────────────────────────────────────────────────────────
interface SchemaWhiteboardProps {
  // Analyze mode props
  originalTables?: OriginalTable[]
  decomposedTables?: DecomposedTable[]
  normalFormAssessments?: NormalFormResult[]
  // Design mode props
  designEntities?: DesignEntity[]
  designRelationships?: DesignRelationship[]
  onEntityRename?: (tableName: string, newName: string) => void
}

type ViewMode = 'before' | 'after' | 'split'

export default function SchemaWhiteboard({
  originalTables = [],
  decomposedTables = [],
  normalFormAssessments = [],
  designEntities = [],
  designRelationships = [],
  onEntityRename,
}: SchemaWhiteboardProps) {
  const isDesignMode = designEntities.length > 0
  const [view, setView] = useState<ViewMode>(isDesignMode ? 'after' : 'before')

  const handleRename = useCallback((id: string, newName: string) => {
    if (onEntityRename) {
      // strip prefix
      const name = id.replace(/^(orig_|dec_|ent_)/, '')
      onEntityRename(name, newName)
    }
  }, [onEntityRename])

  // Build before/after node sets
  const { nodes: beforeNodes, edges: beforeEdges } = useMemo(() => {
    if (isDesignMode) return { nodes: [], edges: [] }
    return buildFromOriginal(originalTables, normalFormAssessments, handleRename)
  }, [originalTables, normalFormAssessments, isDesignMode, handleRename])

  const { nodes: afterNodes, edges: afterEdges } = useMemo(() => {
    if (isDesignMode) {
      return buildFromDesign(designEntities, designRelationships, handleRename)
    }
    if (decomposedTables.length > 0) {
      return buildFromDecomposed(decomposedTables, handleRename)
    }
    return buildFromOriginal(originalTables, normalFormAssessments, handleRename)
  }, [decomposedTables, designEntities, designRelationships, originalTables, normalFormAssessments, isDesignMode, handleRename])

  const showBefore = !isDesignMode && (view === 'before' || view === 'split')
  const showAfter = view === 'after' || view === 'split' || isDesignMode

  const nfGrades = ['BCNF', '3NF', '2NF', '1NF', '<1NF']
  const nfColors: Record<string, string> = {
    BCNF: '#10b981', '3NF': '#3b82f6', '2NF': '#f59e0b', '1NF': '#f97316', '<1NF': '#ef4444'
  }

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        {/* NF Legend - top left */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-text-muted font-medium">Normal Forms:</span>
          {nfGrades.map(nf => (
            <span key={nf} className="flex items-center gap-1 text-xs">
              <span className="w-2 h-2 rounded-full" style={{ background: nfColors[nf] }} />
              <span className="text-text-secondary">{nf}</span>
            </span>
          ))}
        </div>

        {/* View toggle (only in analyze mode) */}
        {!isDesignMode && (
          <div className="flex items-center gap-1 bg-surface rounded-lg p-0.5 border border-border">
            {(['before', 'after', 'split'] as ViewMode[]).map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={cn(
                  'px-3 py-1 rounded-md text-xs font-medium transition-all capitalize',
                  view === v
                    ? 'bg-indigo-500 text-white shadow'
                    : 'text-text-secondary hover:text-text-primary'
                )}
              >
                {v}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Canvas */}
      <div className={cn('flex gap-3 flex-1 min-h-0', view === 'split' && !isDesignMode ? 'flex-row' : 'flex-col')}>
        {showBefore && (
          <FlowPanel
            nodes={beforeNodes}
            edges={beforeEdges}
            label="Original Schema"
            className={view === 'split' ? 'flex-1' : 'flex-1'}
          />
        )}
        {showAfter && (
          <FlowPanel
            nodes={afterNodes}
            edges={afterEdges}
            label={isDesignMode ? 'Schema Design' : 'Normalized Schema'}
            className={view === 'split' ? 'flex-1' : 'flex-1'}
          />
        )}
      </div>
    </div>
  )
}

// ─── FlowPanel ────────────────────────────────────────────────────────────────
function FlowPanel({ nodes: initNodes, edges: initEdges, label, className }: {
  nodes: Node[]
  edges: Edge[]
  label: string
  className?: string
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState(initNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initEdges)

  // Re-sync when parent rebuilds nodes (e.g. after chat updates DDL)
  useEffect(() => {
    setNodes(initNodes)
  }, [initNodes, setNodes])

  useEffect(() => {
    setEdges(initEdges)
  }, [initEdges, setEdges])

  const onConnect = useCallback((params: Connection) => {
    setEdges(eds => addEdge(params, eds))
  }, [setEdges])

  return (
    <div className={cn('relative rounded-xl overflow-hidden border border-border', className)} style={{ minHeight: 380 }}>
      <div className="absolute top-3 left-3 z-10 bg-card/80 backdrop-blur-sm border border-border rounded-lg px-3 py-1.5">
        <span className="text-xs font-semibold text-text-secondary">{label}</span>
      </div>
      <div className="absolute top-3 right-3 z-10 bg-card/80 backdrop-blur-sm border border-border rounded-lg px-2 py-1">
        <span className="text-[10px] text-text-muted">Double-click table header to rename · Drag to reposition</span>
      </div>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.3}
        maxZoom={2}
        deleteKeyCode="Delete"
        className="!bg-surface"
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="var(--border-color)" />
        <Controls className="!bg-card !border-border [&_button]:!bg-card [&_button]:!border-border [&_button]:!text-text-secondary" />
        <MiniMap
          className="!bg-card !border-border"
          nodeColor={n => nfBorderColor((n.data as any)?.nf || 'BCNF')}
          maskColor="rgba(0,0,0,0.3)"
        />
      </ReactFlow>
    </div>
  )
}
