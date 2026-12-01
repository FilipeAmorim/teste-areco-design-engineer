/**
 * Tipos do domínio. Nenhum tipo aqui conhece React ou a UI.
 */

// ---------------------------------------------------------------------------
// Esquema (camada semântica: nome técnico + nome de negócio)
// ---------------------------------------------------------------------------

export type SourceId = 'pedidos' | 'itens' | 'clientes' | 'produtos' | 'vendedores' | 'historico'

/** Identificador de campo no formato `fonte.chave`, ex.: `clientes.uf`. */
export type FieldId = `${SourceId}.${string}`

export type FieldType = 'text' | 'number' | 'currency' | 'percent' | 'date' | 'enum'

export interface Field {
  id: FieldId
  sourceId: SourceId
  /** Chave da coluna nas linhas de dados fictícios. */
  key: string
  /** Nome da coluna no banco (aparece só no SQL avançado). */
  technicalName: string
  /** Nome de negócio exibido na interface. */
  label: string
  type: FieldType
  description?: string
  sensitive?: boolean
  /** Chaves de relacionamento: usadas para ligar fontes, não oferecidas para seleção. */
  internal?: boolean
  /** Campo calculado (ex.: valor total = quantidade × preço). */
  computed?: boolean
  /** Expressão SQL para campos calculados; `{t}` é substituído pelo apelido da tabela. */
  sqlExpression?: string
  /** Faz sentido somar a coluna no rodapé (quantidades e valores). */
  additive?: boolean
  /** Rótulo quando o campo é contado (ex.: "Quantidade de pedidos"). */
  countLabel?: string
  enumValues?: string[]
}

export interface Source {
  id: SourceId
  technicalName: string
  label: string
  description: string
  fields: Field[]
}

/** Relacionamento N:1 — `from` aponta para `to` (ex.: item → pedido). */
export interface Relationship {
  from: SourceId
  fromKey: string
  to: SourceId
  toKey: string
  label: string
}

export interface Schema {
  sources: Source[]
  relationships: Relationship[]
}

/**
 * Um campo que existe, mas que o usuário não pode ver. Só carrega o nome de negócio,
 * para que o agente consiga explicar o bloqueio — nunca tipo, nome técnico ou dados.
 */
export interface RestrictedField {
  id: FieldId
  label: string
  sourceLabel: string
}

/** O que o agente recebe: o esquema filtrado pelas permissões da pessoa. */
export interface VisibleSchema extends Schema {
  restricted: RestrictedField[]
}

// ---------------------------------------------------------------------------
// Pessoas e permissões
// ---------------------------------------------------------------------------

export type RoleId = 'analista' | 'gestor' | 'consultora'

export interface Role {
  id: RoleId
  label: string
  /** Fontes visíveis. `'all'` = todas. */
  sources: SourceId[] | 'all'
  /** Campos sensíveis liberados. `'all'` = todos. */
  sensitiveFields: FieldId[] | 'all'
  /** Grupos para os quais pode publicar. `'all'` = qualquer grupo. */
  publishGroups: string[] | 'all'
  /** Pode sobrescrever consultas usadas por relatórios de outras pessoas (com confirmação). */
  canOverwriteShared: boolean
  /** Pode editar relatórios publicados de outras pessoas. */
  canEditOthersReports: boolean
  canSeeSql: boolean
  /** Ações desta função aparecem destacadas na auditoria. */
  auditHighlight: boolean
}

export interface User {
  id: string
  name: string
  role: RoleId
  title: string
  groups: string[]
}

// ---------------------------------------------------------------------------
// Consulta em construção (blocos)
// ---------------------------------------------------------------------------

export type Origin = 'ai' | 'user'
export type ReviewStatus = 'pending' | 'accepted' | 'edited'
export type Confidence = 'alta' | 'media' | 'baixa'
export type Aggregation = 'sum' | 'count' | 'avg' | 'min' | 'max'
export type SortDirection = 'asc' | 'desc'

export type FilterOperator =
  'eq' | 'neq' | 'in' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'period'

export type PeriodPreset =
  | 'mes_atual'
  | 'mes_anterior'
  | 'ultimo_trimestre'
  | 'ultimos_30_dias'
  | 'ultimos_6_meses'
  | 'proximos_30_dias'

export type FilterValue = string | number | string[]

interface BlockBase {
  id: string
  origin: Origin
  status: ReviewStatus
  /** Frase curta explicando por que o agente sugeriu o bloco. */
  reason?: string
  confidence?: Confidence
  /** Bloco que referencia um campo ao qual a pessoa não tem acesso. Nunca é executado. */
  locked?: boolean
  lockedReason?: string
}

export interface SourceBlock extends BlockBase {
  kind: 'source'
  sourceId: SourceId
}

export interface FieldBlock extends BlockBase {
  kind: 'field'
  fieldId: FieldId
  aggregation?: Aggregation
  /** Rótulo da coluna no relatório (opcional). */
  label?: string
}

export interface FilterBlock extends BlockBase {
  kind: 'filter'
  fieldId: FieldId
  operator: FilterOperator
  value: FilterValue
}

export interface GroupBlock extends BlockBase {
  kind: 'group'
  fieldId: FieldId
}

export interface SortBlock extends BlockBase {
  kind: 'sort'
  fieldId: FieldId
  aggregation?: Aggregation
  direction: SortDirection
}

export type Block = SourceBlock | FieldBlock | FilterBlock | GroupBlock | SortBlock
export type BlockKind = Block['kind']

export interface QueryDraft {
  sources: SourceBlock[]
  fields: FieldBlock[]
  filters: FilterBlock[]
  groups: GroupBlock[]
  sorts: SortBlock[]
  limit: number | null
}

/** Diferença entre duas propostas (usada para destacar refinamentos). */
export interface DraftDiff {
  added: string[]
  removed: Block[]
  changed: string[]
  limitChanged: boolean
}

// ---------------------------------------------------------------------------
// Consultas salvas, relatórios, versões
// ---------------------------------------------------------------------------

export interface Version {
  id: string
  number: number
  createdAt: string
  authorId: string
  summary: string
  changes: string[]
  createdWithAi: boolean
  reviewedBy?: string
  draft: QueryDraft
}

export interface SavedQuery {
  id: string
  name: string
  ownerId: string
  versions: Version[]
}

export type Visibility = 'pessoal' | 'publicado'

export interface Report {
  id: string
  name: string
  description: string
  module: string
  queryId: string
  ownerId: string
  visibility: Visibility
  publishedTo: string[]
  createdWithAi: boolean
  updatedAt: string
}

// ---------------------------------------------------------------------------
// Auditoria
// ---------------------------------------------------------------------------

export type AuditType =
  | 'proposta_gerada'
  | 'bloco_aceito'
  | 'bloco_editado'
  | 'bloco_removido'
  | 'bloco_adicionado'
  | 'campo_bloqueado'
  | 'solicitacao_acesso'
  | 'salvamento'
  | 'publicacao'
  | 'sobrescrita'
  | 'desfazer'
  | 'restauracao'
  | 'recusa_acao_perigosa'
  | 'falha_agente'
  | 'troca_persona'

export interface AuditEvent {
  id: string
  at: string
  userId: string
  type: AuditType
  description: string
  /** Destaque visual (ex.: ações da consultora). */
  highlighted: boolean
  reportId?: string
}

// ---------------------------------------------------------------------------
// Resultado de consulta (prévia)
// ---------------------------------------------------------------------------

export type CellValue = string | number | null

export interface ResultColumn {
  key: string
  label: string
  type: FieldType
}

export interface QueryResult {
  columns: ResultColumn[]
  rows: Record<string, CellValue>[]
  totalRows: number
  totals: Record<string, number>
  warnings: string[]
}
