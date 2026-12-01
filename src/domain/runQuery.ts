import { periodRange, isPeriodPreset } from './dates'
import { aggregatedLabel } from './draft'
import { activeBlocks, planJoins, QueryError } from './joins'
import { canSeeFieldId } from './permissions'
import { getFieldDefinition, SCHEMA } from './schema'
import type {
  Aggregation,
  CellValue,
  FieldId,
  FilterBlock,
  QueryDraft,
  QueryResult,
  ResultColumn,
  Schema,
  SourceId,
  User,
} from './types'

export type Row = Record<string, CellValue>
export type Dataset = Record<SourceId, Row[]>
type JoinedRow = Record<string, CellValue>

export { QueryError }

/** Chave de uma coluna no resultado: `soma:itens.valorTotal` ou `clientes.uf`. */
export function columnKey(fieldId: FieldId, aggregation?: Aggregation): string {
  return aggregation ? `${aggregation}:${fieldId}` : fieldId
}

// ---------------------------------------------------------------------------
// Ligação das fontes
// ---------------------------------------------------------------------------

function joinRows(draft: QueryDraft, data: Dataset, schema: Schema): JoinedRow[] {
  const plan = planJoins(draft, schema)
  const indexes = new Map<string, Map<CellValue, Row>>()
  const indexFor = (source: SourceId, key: string) => {
    const id = `${source}.${key}`
    let index = indexes.get(id)
    if (!index) {
      index = new Map(data[source].map((r) => [r[key], r]))
      indexes.set(id, index)
    }
    return index
  }

  return data[plan.root].map((rootRow) => {
    const rowsBySource = new Map<SourceId, Row | undefined>([[plan.root, rootRow]])
    for (const step of plan.steps) {
      const parent = rowsBySource.get(step.via.from)
      const fk = parent?.[step.via.fromKey]
      rowsBySource.set(
        step.source,
        fk === undefined ? undefined : indexFor(step.source, step.via.toKey).get(fk),
      )
    }
    const joined: JoinedRow = {}
    for (const [source, row] of rowsBySource) {
      if (!row) continue
      for (const [key, value] of Object.entries(row)) joined[`${source}.${key}`] = value
    }
    return joined
  })
}

// ---------------------------------------------------------------------------
// Filtros
// ---------------------------------------------------------------------------

function matchesFilter(row: JoinedRow, filter: FilterBlock): boolean {
  const value = row[filter.fieldId]
  const target = filter.value
  switch (filter.operator) {
    case 'eq':
      return value === target
    case 'neq':
      return value !== target
    case 'in':
      return Array.isArray(target) && target.includes(String(value))
    case 'gt':
      return typeof value === 'number' && value > Number(target)
    case 'gte':
      return compare(value, target) >= 0
    case 'lt':
      return typeof value === 'number' && value < Number(target)
    case 'lte':
      return compare(value, target) <= 0
    case 'contains':
      return String(value ?? '')
        .toLowerCase()
        .includes(String(target).toLowerCase())
    case 'period': {
      if (!isPeriodPreset(target) || typeof value !== 'string') return false
      const [start, end] = periodRange(target)
      return value >= start && value <= end
    }
  }
}

function compare(a: CellValue | undefined, b: CellValue | string[]): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a ?? '').localeCompare(String(b))
}

// ---------------------------------------------------------------------------
// Agregação
// ---------------------------------------------------------------------------

function aggregate(values: CellValue[], aggregation: Aggregation): number | null {
  if (aggregation === 'count') return new Set(values.filter((v) => v !== null)).size
  const nums = values.filter((v): v is number => typeof v === 'number')
  if (nums.length === 0) return null
  switch (aggregation) {
    case 'sum':
      return round(nums.reduce((s, n) => s + n, 0))
    case 'avg':
      return round(nums.reduce((s, n) => s + n, 0) / nums.length)
    case 'min':
      return Math.min(...nums)
    case 'max':
      return Math.max(...nums)
  }
}

function round(n: number): number {
  return Math.round(n * 100) / 100
}

function sortValue(a: CellValue | undefined, b: CellValue | undefined): number {
  if (a === b) return 0
  if (a === null || a === undefined) return 1
  if (b === null || b === undefined) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'pt-BR')
}

// ---------------------------------------------------------------------------
// Execução
// ---------------------------------------------------------------------------

/**
 * Executa o rascunho sobre os dados fictícios em memória.
 * Blocos bloqueados nunca são executados. Se `user` for informado, campos que a pessoa não
 * pode ver são recusados mesmo que apareçam no rascunho (defesa em profundidade).
 */
export function runQuery(
  draft: QueryDraft,
  data: Dataset,
  options: { user?: User; schema?: Schema } = {},
): QueryResult {
  const schema = options.schema ?? SCHEMA
  const fields = activeBlocks(draft.fields)
  const filters = activeBlocks(draft.filters)
  const groups = activeBlocks(draft.groups)
  const sorts = activeBlocks(draft.sorts)

  if (activeBlocks(draft.filters).length !== draft.filters.length) {
    throw new QueryError(
      'A prévia não pode ser gerada: há um filtro com um campo ao qual você não tem acesso. ' +
        'Remova o filtro bloqueado ou solicite acesso.',
    )
  }

  if (options.user) {
    const user = options.user
    for (const b of [...fields, ...filters, ...groups, ...sorts]) {
      if (!canSeeFieldId(user, b.fieldId, schema)) {
        throw new QueryError('A consulta usa um campo ao qual você não tem acesso.')
      }
    }
  }

  const warnings: string[] = []
  const rows = joinRows(draft, data, schema).filter((r) =>
    filters.every((f) => matchesFilter(r, f)),
  )
  const isAggregated = groups.length > 0 || fields.some((f) => f.aggregation)

  let columns: ResultColumn[]
  let result: Row[]

  if (!isAggregated) {
    const sorted = [...rows]
    sorted.sort((a, b) => {
      for (const s of sorts) {
        const diff = sortValue(a[s.fieldId], b[s.fieldId])
        if (diff !== 0) return s.direction === 'asc' ? diff : -diff
      }
      return 0
    })
    columns = fields.map((f) => ({
      key: columnKey(f.fieldId),
      label: f.label ?? aggregatedLabel(f.fieldId),
      type: getFieldDefinition(f.fieldId)?.type ?? 'text',
    }))
    result = sorted.map((r) => Object.fromEntries(columns.map((c) => [c.key, r[c.key] ?? null])))
  } else {
    const groupIds = groups.map((g) => g.fieldId)
    const measures = fields.filter((f) => f.aggregation)
    for (const f of fields) {
      if (!f.aggregation && !groupIds.includes(f.fieldId)) {
        warnings.push(
          `"${aggregatedLabel(f.fieldId)}" ficou fora da prévia: em relatórios agrupados, ` +
            'escolha um resumo (soma, quantidade...) ou inclua o campo em "Agrupar por".',
        )
      }
    }
    columns = [
      ...groupIds.map((id) => ({
        key: columnKey(id),
        label: aggregatedLabel(id),
        type: getFieldDefinition(id)?.type ?? 'text',
      })),
      ...measures.map((m) => ({
        key: columnKey(m.fieldId, m.aggregation),
        label: m.label ?? aggregatedLabel(m.fieldId, m.aggregation),
        type:
          m.aggregation === 'count'
            ? ('number' as const)
            : (getFieldDefinition(m.fieldId)?.type ?? 'number'),
      })),
    ]
    const buckets = new Map<string, JoinedRow[]>()
    for (const r of rows) {
      const key = JSON.stringify(groupIds.map((id) => r[id] ?? null))
      const bucket = buckets.get(key)
      if (bucket) bucket.push(r)
      else buckets.set(key, [r])
    }
    if (groupIds.length === 0 && rows.length === 0) buckets.clear()
    result = [...buckets.values()].map((bucket) => {
      const out: Row = {}
      for (const id of groupIds) out[columnKey(id)] = bucket[0][id] ?? null
      for (const m of measures) {
        out[columnKey(m.fieldId, m.aggregation)] = aggregate(
          bucket.map((r) => r[m.fieldId] ?? null),
          m.aggregation as Aggregation,
        )
      }
      return out
    })
    const keys = new Set(columns.map((c) => c.key))
    const validSorts = sorts.filter((s) => {
      const ok = keys.has(columnKey(s.fieldId, s.aggregation))
      if (!ok) {
        warnings.push(
          `A ordenação por "${aggregatedLabel(s.fieldId, s.aggregation)}" foi ignorada porque a coluna não está no resultado.`,
        )
      }
      return ok
    })
    result.sort((a, b) => {
      for (const s of validSorts) {
        const k = columnKey(s.fieldId, s.aggregation)
        const diff = sortValue(a[k], b[k])
        if (diff !== 0) return s.direction === 'asc' ? diff : -diff
      }
      return 0
    })
  }

  if (draft.limit && draft.limit > 0) result = result.slice(0, draft.limit)

  return {
    columns,
    rows: result,
    totalRows: result.length,
    totals: computeTotals(columns, result),
    warnings,
  }
}

function computeTotals(columns: ResultColumn[], rows: Row[]): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const c of columns) {
    const [agg, fieldId] = c.key.includes(':') ? c.key.split(':') : [undefined, c.key]
    const additive = getFieldDefinition(fieldId)?.additive
    const summable = agg === 'sum' || (agg === undefined && additive)
    if (!summable) continue
    totals[c.key] = round(
      rows.reduce((s, r) => s + (typeof r[c.key] === 'number' ? (r[c.key] as number) : 0), 0),
    )
  }
  return totals
}
