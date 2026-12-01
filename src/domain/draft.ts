import { PERIOD_LABELS, periodDescription, isPeriodPreset } from './dates'
import { formatValue } from './format'
import { canSeeFieldId, canSeeSource } from './permissions'
import { fieldLabel, getFieldDefinition, sourceLabel, sourceOfField } from './schema'
import type {
  Aggregation,
  Block,
  BlockKind,
  DraftDiff,
  FieldBlock,
  FieldId,
  FilterBlock,
  FilterOperator,
  FilterValue,
  GroupBlock,
  QueryDraft,
  SortBlock,
  SortDirection,
  SourceBlock,
  SourceId,
  User,
} from './types'

// ---------------------------------------------------------------------------
// Construção
// ---------------------------------------------------------------------------

let counter = 0
export function createId(prefix: string): string {
  counter += 1
  return `${prefix}-${counter.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`
}

export function emptyDraft(): QueryDraft {
  return { sources: [], fields: [], filters: [], groups: [], sorts: [], limit: null }
}

type Meta = Partial<Pick<Block, 'origin' | 'status' | 'reason' | 'confidence'>>

function meta(m: Meta = {}) {
  const origin = m.origin ?? 'user'
  return {
    id: createId('b'),
    origin,
    status: m.status ?? (origin === 'ai' ? 'pending' : 'accepted'),
    reason: m.reason,
    confidence: m.confidence,
  } as const
}

export function sourceBlock(sourceId: SourceId, m?: Meta): SourceBlock {
  return { ...meta(m), kind: 'source', sourceId }
}

export function fieldBlock(fieldId: FieldId, aggregation?: Aggregation, m?: Meta): FieldBlock {
  return { ...meta(m), kind: 'field', fieldId, aggregation }
}

export function filterBlock(
  fieldId: FieldId,
  operator: FilterOperator,
  value: FilterValue,
  m?: Meta,
): FilterBlock {
  return { ...meta(m), kind: 'filter', fieldId, operator, value }
}

export function groupBlock(fieldId: FieldId, m?: Meta): GroupBlock {
  return { ...meta(m), kind: 'group', fieldId }
}

export function sortBlock(
  fieldId: FieldId,
  direction: SortDirection,
  aggregation?: Aggregation,
  m?: Meta,
): SortBlock {
  return { ...meta(m), kind: 'sort', fieldId, direction, aggregation }
}

// ---------------------------------------------------------------------------
// Consulta e transformação
// ---------------------------------------------------------------------------

export const SECTION_OF: Record<BlockKind, keyof Omit<QueryDraft, 'limit'>> = {
  source: 'sources',
  field: 'fields',
  filter: 'filters',
  group: 'groups',
  sort: 'sorts',
}

export function allBlocks(draft: QueryDraft): Block[] {
  return [...draft.sources, ...draft.fields, ...draft.filters, ...draft.groups, ...draft.sorts]
}

export function findBlock(draft: QueryDraft, id: string): Block | undefined {
  return allBlocks(draft).find((b) => b.id === id)
}

export function isDraftEmpty(draft: QueryDraft): boolean {
  return allBlocks(draft).length === 0
}

export function cloneDraft(draft: QueryDraft): QueryDraft {
  return structuredClone(draft)
}

/** Substitui um bloco mantendo a posição. */
export function replaceBlock(draft: QueryDraft, block: Block): QueryDraft {
  const section = SECTION_OF[block.kind]
  const list = draft[section] as Block[]
  return { ...draft, [section]: list.map((b) => (b.id === block.id ? block : b)) }
}

export function removeBlock(draft: QueryDraft, id: string): QueryDraft {
  return {
    ...draft,
    sources: draft.sources.filter((b) => b.id !== id),
    fields: draft.fields.filter((b) => b.id !== id),
    filters: draft.filters.filter((b) => b.id !== id),
    groups: draft.groups.filter((b) => b.id !== id),
    sorts: draft.sorts.filter((b) => b.id !== id),
  }
}

export function addBlock(draft: QueryDraft, block: Block): QueryDraft {
  const section = SECTION_OF[block.kind]
  return { ...draft, [section]: [...(draft[section] as Block[]), block] }
}

/** Garante que a fonte do campo esteja listada em "Fontes". */
export function ensureSourceFor(draft: QueryDraft, fieldId: FieldId, m?: Meta): QueryDraft {
  const sourceId = sourceOfField(fieldId)
  if (draft.sources.some((s) => s.sourceId === sourceId)) return draft
  return addBlock(draft, sourceBlock(sourceId, m))
}

export function pendingAiBlocks(draft: QueryDraft): Block[] {
  return allBlocks(draft).filter((b) => b.origin === 'ai' && b.status === 'pending' && !b.locked)
}

export function lowConfidencePending(draft: QueryDraft): Block[] {
  return pendingAiBlocks(draft).filter((b) => b.confidence === 'baixa')
}

export function lockedBlocks(draft: QueryDraft): Block[] {
  return allBlocks(draft).filter((b) => b.locked)
}

export function acceptAll(draft: QueryDraft, predicate: (b: Block) => boolean = () => true) {
  const accept = <T extends Block>(b: T): T =>
    b.origin === 'ai' && b.status === 'pending' && !b.locked && predicate(b)
      ? { ...b, status: 'accepted' }
      : b
  return {
    ...draft,
    sources: draft.sources.map(accept),
    fields: draft.fields.map(accept),
    filters: draft.filters.map(accept),
    groups: draft.groups.map(accept),
    sorts: draft.sorts.map(accept),
  }
}

export function blockFieldId(block: Block): FieldId | null {
  return block.kind === 'source' ? null : block.fieldId
}

/**
 * Marca como bloqueados os blocos que usam campos que a pessoa não pode ver.
 * Usado ao abrir um relatório existente com outra persona.
 */
export function lockForUser(draft: QueryDraft, user: User): QueryDraft {
  const lock = <T extends Block>(b: T): T => {
    const fieldId = blockFieldId(b)
    const visible =
      b.kind === 'source' ? canSeeSource(user, b.sourceId) : canSeeFieldId(user, fieldId ?? '')
    if (visible) return b.locked ? { ...b, locked: false, lockedReason: undefined } : b
    return {
      ...b,
      locked: true,
      lockedReason: `Você não tem acesso a ${blockSubject(b)}. Peça ao seu gestor.`,
    }
  }
  return {
    ...draft,
    sources: draft.sources.map(lock),
    fields: draft.fields.map(lock),
    filters: draft.filters.map(lock),
    groups: draft.groups.map(lock),
    sorts: draft.sorts.map(lock),
  }
}

function blockSubject(b: Block): string {
  return b.kind === 'source' ? sourceLabel(b.sourceId) : fieldLabel(b.fieldId)
}

// ---------------------------------------------------------------------------
// Diff entre propostas
// ---------------------------------------------------------------------------

/** Identidade de negócio de um bloco (independe do id). */
export function blockKey(b: Block): string {
  switch (b.kind) {
    case 'source':
      return `source:${b.sourceId}`
    case 'field':
      return `field:${b.fieldId}:${b.aggregation ?? ''}`
    case 'filter':
      return `filter:${b.fieldId}`
    case 'group':
      return `group:${b.fieldId}`
    case 'sort':
      return `sort:${b.fieldId}:${b.aggregation ?? ''}`
  }
}

function blockSignature(b: Block): string {
  switch (b.kind) {
    case 'filter':
      return `${b.operator}=${JSON.stringify(b.value)}`
    case 'sort':
      return b.direction
    default:
      return ''
  }
}

export function diffDrafts(prev: QueryDraft, next: QueryDraft): DraftDiff {
  const prevByKey = new Map(allBlocks(prev).map((b) => [blockKey(b), b]))
  const nextByKey = new Map(allBlocks(next).map((b) => [blockKey(b), b]))
  const added: string[] = []
  const changed: string[] = []
  for (const [key, b] of nextByKey) {
    const old = prevByKey.get(key)
    if (!old) added.push(b.id)
    else if (blockSignature(old) !== blockSignature(b)) changed.push(b.id)
  }
  const removed = [...prevByKey].filter(([key]) => !nextByKey.has(key)).map(([, b]) => b)
  return { added, removed, changed, limitChanged: prev.limit !== next.limit }
}

export function isDiffEmpty(diff: DraftDiff): boolean {
  return (
    diff.added.length === 0 &&
    diff.removed.length === 0 &&
    diff.changed.length === 0 &&
    !diff.limitChanged
  )
}

// ---------------------------------------------------------------------------
// Descrição em linguagem de negócio
// ---------------------------------------------------------------------------

export const AGGREGATION_LABELS: Record<Aggregation, string> = {
  sum: 'Soma',
  count: 'Quantidade',
  avg: 'Média',
  min: 'Menor',
  max: 'Maior',
}

export const OPERATOR_LABELS: Record<FilterOperator, string> = {
  eq: 'é',
  neq: 'não é',
  in: 'é um de',
  gt: 'maior que',
  gte: 'a partir de',
  lt: 'menor que',
  lte: 'até',
  contains: 'contém',
  period: 'no período',
}

export function aggregatedLabel(fieldId: FieldId, aggregation?: Aggregation): string {
  const label = fieldLabel(fieldId)
  if (!aggregation) return label
  const countLabel = getFieldDefinition(fieldId)?.countLabel
  if (aggregation === 'count' && countLabel) return countLabel
  return `${AGGREGATION_LABELS[aggregation]} de ${label.charAt(0).toLowerCase()}${label.slice(1)}`
}

export function filterValueLabel(block: FilterBlock): string {
  if (block.operator === 'period') {
    return isPeriodPreset(block.value) ? periodDescription(block.value) : String(block.value)
  }
  const type = getFieldDefinition(block.fieldId)?.type ?? 'text'
  if (Array.isArray(block.value)) return block.value.join(', ')
  return formatValue(type, block.value)
}

export function describeBlock(block: Block): string {
  switch (block.kind) {
    case 'source':
      return sourceLabel(block.sourceId)
    case 'field':
      return block.label ?? aggregatedLabel(block.fieldId, block.aggregation)
    case 'filter': {
      const label = fieldLabel(block.fieldId)
      if (block.operator === 'period') return `${label}: ${filterValueLabel(block)}`
      return `${label} ${OPERATOR_LABELS[block.operator]} ${filterValueLabel(block)}`
    }
    case 'group':
      return fieldLabel(block.fieldId)
    case 'sort': {
      const label = aggregatedLabel(block.fieldId, block.aggregation)
      const type = getFieldDefinition(block.fieldId)?.type
      const textual = !block.aggregation && (type === 'text' || type === 'enum')
      const dir =
        block.direction === 'desc'
          ? textual
            ? 'Z → A'
            : 'maior → menor'
          : textual
            ? 'A → Z'
            : 'menor → maior'
      return `${label} (${dir})`
    }
  }
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`
}

/** Resumo do relatório em uma frase, para a revisão final. */
export function describeDraft(draft: QueryDraft): string {
  const active = (b: Block) => !b.locked
  const fields = draft.fields.filter(active).map(describeBlock)
  const sources = draft.sources.filter(active).map(describeBlock)
  const filters = draft.filters.filter(active).map(describeBlock)
  const groups = draft.groups.filter(active).map(describeBlock)
  const sorts = draft.sorts.filter(active).map(describeBlock)
  if (fields.length === 0 && groups.length === 0) return 'O relatório ainda não tem campos.'

  const parts = [`Mostra ${joinList([...groups, ...fields].map((f) => f.toLowerCase()))}`]
  if (sources.length) parts.push(`a partir de ${joinList(sources)}`)
  if (filters.length) parts.push(`considerando apenas ${joinList(filters)}`)
  if (groups.length) parts.push(`uma linha por ${joinList(groups.map((g) => g.toLowerCase()))}`)
  if (sorts.length) parts.push(`ordenado por ${joinList(sorts.map((s) => s.toLowerCase()))}`)
  if (draft.limit) parts.push(`limitado às ${draft.limit} primeiras linhas`)
  return `${parts.join(', ')}.`
}

export { PERIOD_LABELS }
