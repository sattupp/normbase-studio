export interface FD {
  determinant: string[]
  dependent: string[]
  is_heuristic: boolean
  confidence: number
  source: string
}

export interface CandidateKey {
  attributes: string[]
}

export interface NormalFormResult {
  normal_form: string
  passes: boolean
  violations: Array<{
    type: string
    explanation: string
    determinant?: string[]
    dependent?: string
    columns?: string[]
    column?: string
  }>
  explanation: string
}

export interface OriginalColumn {
  name: string
  type: string
  is_pk: boolean
  is_fk: boolean
  nullable: boolean
  referenced_table?: string
}

export interface OriginalTable {
  name: string
  highest_normal_form: string
  columns: OriginalColumn[]
  candidate_keys: string[][]
}

export interface DecomposedTable {
  name: string
  attributes: string[]
  candidate_keys: string[][]
  normal_form: string
  source_table: string
}

export interface ConcurrencyRisk {
  risk_type: string
  severity: 'critical' | 'high' | 'medium' | 'low'
  table: string
  column: string
  description: string
  cause: string
  mitigation: string
  isolation_level_fix: string
  performance_impact: string
  example_fix: string
}

export interface ConcurrencyReport {
  overall_risk_score: number
  summary: string
  risks: ConcurrencyRisk[]
}

export interface MigrationScript {
  up_sql: string
  down_sql: string
  steps: Array<{ step: number; action: string; sql: string; risk: string; reversible: boolean }>
  rollout_checklist: string[]
  risk_level: string
  estimated_downtime: string
  backward_compatible: boolean
  breaking_changes: string[]
}

export interface SchemaSmell {
  type: string
  severity: string
  description: string
  column?: string
  columns?: string[]
}

export interface NormalizationResult {
  highest_normal_form: string
  functional_dependencies: FD[]
  candidate_keys: string[][]
  normal_form_assessments: NormalFormResult[]
  decomposed_tables: DecomposedTable[]
  lossless_join: boolean
}

export interface AnalysisResult {
  original_tables: OriginalTable[]
  normalization: NormalizationResult
  anomalies: any[]
  schema_smells: SchemaSmell[]
  concurrency: ConcurrencyReport
  migration: Partial<MigrationScript>
  executive_summary: string
  validation: { checks: Array<{ name: string; passed: boolean }> }
}

export interface AnalysisStep {
  id: string
  label: string
  status: 'pending' | 'running' | 'done' | 'error'
}

// Guided design types
export interface DesignColumn {
  name: string
  type: string
  constraints?: string
  default?: string
  note?: string
}

export interface DesignEntity {
  name: string
  icon: string
  description?: string
  columns: DesignColumn[]
  nf_note: string
  concurrency_note: string
  design_tip: string
}

export interface DesignRelationship {
  from: string
  to: string
  type: '1:N' | 'N:M' | '1:1'
  label?: string
}

export interface DesignTransaction {
  name: string
  steps: string[]
  isolation: string
  note: string
  acid_property?: string
}

export interface DesignHotspot {
  table: string
  column: string
  severity: 'critical' | 'high' | 'medium' | 'low'
  reason: string
  mitigation: string
}

export interface DesignWarning {
  type: string
  message: string
  suggestion: string
}

export interface LearningPathItem {
  concept: string
  simple_explanation?: string   // Plain-English analogy, no jargon
  why_matters: string
  example: string
  anti_pattern?: string         // What the WRONG version looks like
  key_insight: string
}

export interface GuidedDesignResult {
  ok: boolean
  error?: string
  domain: string
  domain_label: string
  domain_emoji: string
  entities: DesignEntity[]
  relationships: DesignRelationship[]
  transactions: DesignTransaction[]
  hotspots: DesignHotspot[]
  design_warnings: DesignWarning[]
  generated_ddl: string
  learning_path: LearningPathItem[]
}
