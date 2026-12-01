import { periodRange, isPeriodPreset } from './dates'
import { aggregatedLabel } from './draft'
import { activeBlocks, planJoins, QueryError } from './joins'
import { getFieldDefinition, getSource, SCHEMA } from './schema'
import type { Aggregation, FieldId, FilterBlock, QueryDraft, Schema, SourceId } from './types'

/**
 * Gera o SQL equivalente ao rascunho — APENAS para exibição (visualização avançada).
 * O SQL nunca é executado e é sempre uma única instrução SELECT.
 */

const ALIASES: Record<SourceId, string> = {
  pedidos: 'P',
  itens: 'I',
  clientes: 'C',
  produtos: 'M',
  vendedores: 'V',
  historico: 'H',
}

const SQL_AGG: Record<Aggregation, string> = {
  sum: 'SUM',
  count: 'COUNT',
  avg: 'AVG',
  min: 'MIN',
  max: 'MAX',
}

function quoteString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

function quoteAlias(label: string): string {
  return `[${label.replace(/]/g, ']]')}]`
}

function literal(value: string | number): string {
  return typeof value === 'number' && Number.isFinite(value)
    ? String(value)
    : quoteString(String(value))
}

function columnExpr(fieldId: FieldId, schema: Schema): string {
  const field = getFieldDefinition(fieldId)
  if (!field) throw new QueryError(`Campo desconhecido: ${fieldId}`)
  const source = getSource(schema, field.sourceId)
  if (!source) throw new QueryError(`Fonte desconhecida: ${field.sourceId}`)
  const alias = ALIASES[field.sourceId]
  return field.sqlExpression
    ? field.sqlExpression.replace(/\{t\}/g, alias)
    : `${alias}.${field.technicalName}`
}

function aggExpr(fieldId: FieldId, aggregation: Aggregation | undefined, schema: Schema): string {
  const col = columnExpr(fieldId, schema)
  if (!aggregation) return col
  if (aggregation === 'count') return `COUNT(DISTINCT ${col})`
  return `${SQL_AGG[aggregation]}(${col})`
}

function filterExpr(filter: FilterBlock, schema: Schema): string {
  const col = columnExpr(filter.fieldId, schema)
  const v = filter.value
  switch (filter.operator) {
    case 'eq':
      return `${col} = ${literal(v as string | number)}`
    case 'neq':
      return `${col} <> ${literal(v as string | number)}`
    case 'in':
      return `${col} IN (${(Array.isArray(v) ? v : [String(v)]).map(quoteString).join(', ')})`
    case 'gt':
      return `${col} > ${literal(v as string | number)}`
    case 'gte':
      return `${col} >= ${literal(v as string | number)}`
    case 'lt':
      return `${col} < ${literal(v as string | number)}`
    case 'lte':
      return `${col} <= ${literal(v as string | number)}`
    case 'contains':
      return `${col} LIKE ${quoteString(`%${String(v)}%`)}`
    case 'period': {
      if (!isPeriodPreset(v)) throw new QueryError('Período inválido.')
      const [start, end] = periodRange(v)
      return `${col} BETWEEN ${quoteString(start)} AND ${quoteString(end)}`
    }
  }
}

export function queryToSql(draft: QueryDraft, schema: Schema = SCHEMA): string {
  const plan = planJoins(draft, schema)
  const fields = activeBlocks(draft.fields)
  const filters = activeBlocks(draft.filters)
  const groups = activeBlocks(draft.groups)
  const sorts = activeBlocks(draft.sorts)
  const aggregated = groups.length > 0 || fields.some((f) => f.aggregation)

  const selectItems: string[] = []
  const seen = new Set<string>()
  const push = (fieldId: FieldId, aggregation?: Aggregation, label?: string) => {
    const key = `${aggregation ?? ''}:${fieldId}`
    if (seen.has(key)) return
    seen.add(key)
    const alias = quoteAlias(label ?? aggregatedLabel(fieldId, aggregation))
    selectItems.push(`${aggExpr(fieldId, aggregation, schema)} AS ${alias}`)
  }
  if (aggregated) {
    groups.forEach((g) => push(g.fieldId))
    fields.filter((f) => f.aggregation).forEach((f) => push(f.fieldId, f.aggregation, f.label))
  } else {
    fields.forEach((f) => push(f.fieldId, undefined, f.label))
  }
  if (selectItems.length === 0) selectItems.push('COUNT(*) AS [Linhas]')

  const top = draft.limit && draft.limit > 0 ? `TOP ${Math.floor(draft.limit)} ` : ''
  const lines = ['-- Consulta somente leitura, gerada automaticamente a partir dos blocos.']
  lines.push(`SELECT ${top}`)
  lines.push(selectItems.map((s) => `  ${s}`).join(',\n'))

  const rootSource = getSource(schema, plan.root)
  if (!rootSource) throw new QueryError('Fonte desconhecida.')
  lines.push(`FROM ${rootSource.technicalName} ${ALIASES[plan.root]} WITH(NOLOCK)`)
  for (const step of plan.steps) {
    const target = getSource(schema, step.source)
    const fromField = getFieldDefinition(`${step.via.from}.${step.via.fromKey}`)
    const toField = getFieldDefinition(`${step.via.to}.${step.via.toKey}`)
    if (!target || !fromField || !toField) throw new QueryError('Relacionamento inválido.')
    lines.push(
      `  INNER JOIN ${target.technicalName} ${ALIASES[step.source]} WITH(NOLOCK) ON ` +
        `${ALIASES[step.via.to]}.${toField.technicalName} = ${ALIASES[step.via.from]}.${fromField.technicalName}`,
    )
  }
  if (filters.length) {
    lines.push(`WHERE ${filters.map((f) => filterExpr(f, schema)).join('\n  AND ')}`)
  }
  if (aggregated && groups.length) {
    lines.push(`GROUP BY ${groups.map((g) => columnExpr(g.fieldId, schema)).join(', ')}`)
  }
  if (sorts.length) {
    lines.push(
      `ORDER BY ${sorts
        .map(
          (s) =>
            `${aggExpr(s.fieldId, aggregated ? s.aggregation : undefined, schema)} ${s.direction === 'desc' ? 'DESC' : 'ASC'}`,
        )
        .join(', ')}`,
    )
  }
  const sql = lines.join('\n')
  assertReadOnlySql(sql)
  return sql
}

const FORBIDDEN =
  /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|MERGE|EXEC|EXECUTE|CREATE|GRANT|REVOKE)\b/i

/**
 * Remove comentários, literais de texto e identificadores entre colchetes, deixando só a
 * estrutura do SQL para análise. Percorre caractere a caractere para não confundir `--`
 * dentro de um texto com um comentário.
 */
export function stripLiteralsAndComments(sql: string): string {
  let out = ''
  let i = 0
  while (i < sql.length) {
    const ch = sql[i]
    if (ch === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i++
      continue
    }
    if (ch === "'" || ch === '[') {
      const close = ch === "'" ? "'" : ']'
      i++
      while (i < sql.length) {
        if (sql[i] === close && sql[i + 1] === close) {
          i += 2
          continue
        }
        if (sql[i] === close) break
        i++
      }
      i++
      out += ch === "'" ? "''" : '[]'
      continue
    }
    out += ch
    i++
  }
  return out
}

/** Garante que o SQL é uma única instrução SELECT, sem comandos de escrita. */
export function assertReadOnlySql(sql: string): void {
  const structure = stripLiteralsAndComments(sql).trim()
  if (!/^SELECT\b/i.test(structure)) throw new QueryError('SQL gerado não é um SELECT.')
  if (structure.includes(';')) throw new QueryError('SQL gerado contém mais de uma instrução.')
  if (FORBIDDEN.test(structure)) throw new QueryError('SQL gerado contém comando de escrita.')
}
