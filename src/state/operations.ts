import {
  acceptAll,
  allBlocks,
  createId,
  describeBlock,
  diffDrafts,
  removeBlock,
  lockedBlocks,
} from '../domain/draft'
import { roleOf } from '../domain/permissions'
import type { QueryDraft, Report, SavedQuery, User, Version } from '../domain/types'

/**
 * Operações de persistência como funções puras sobre o estado de dados.
 * Cada operação devolve um novo estado — o que torna o "desfazer" trivial (basta guardar o anterior).
 */

export interface DataState {
  queries: SavedQuery[]
  reports: Report[]
}

export function latestVersion(query: SavedQuery): Version {
  return query.versions[query.versions.length - 1]
}

export function findQuery(data: DataState, id: string): SavedQuery | undefined {
  return data.queries.find((q) => q.id === id)
}

export function findReport(data: DataState, id: string): Report | undefined {
  return data.reports.find((r) => r.id === id)
}

/** Relatórios que a pessoa enxerga na lista: os próprios e os publicados para seus grupos. */
export function visibleReports(reports: Report[], user: User): Report[] {
  if (roleOf(user).publishGroups === 'all') return reports
  return reports.filter(
    (r) => r.ownerId === user.id || r.publishedTo.some((g) => user.groups.includes(g)),
  )
}

/** Lista legível do que mudou entre duas versões da consulta. */
export function summarizeChanges(prev: QueryDraft | null, next: QueryDraft): string[] {
  if (!prev) return ['Consulta criada']
  const diff = diffDrafts(prev, next)
  const byId = new Map(allBlocks(next).map((b) => [b.id, b]))
  const label = (id: string) => {
    const b = byId.get(id)
    return b ? describeBlock(b) : id
  }
  const changes = [
    ...diff.added.map((id) => `Adicionado: ${label(id)}`),
    ...diff.changed.map((id) => `Alterado: ${label(id)}`),
    ...diff.removed.map((b) => `Removido: ${describeBlock(b)}`),
  ]
  if (diff.limitChanged) {
    changes.push(next.limit ? `Limite: ${next.limit} linhas` : 'Limite de linhas removido')
  }
  return changes.length ? changes : ['Sem alterações na consulta']
}

/** Ao salvar, tudo que a pessoa não rejeitou conta como revisado. Bloqueados nunca são salvos. */
export function finalizeDraft(draft: QueryDraft): QueryDraft {
  let result = acceptAll(draft)
  for (const b of lockedBlocks(result)) result = removeBlock(result, b.id)
  return result
}

interface Meta {
  user: User
  now: string
  createdWithAi: boolean
}

function newVersion(
  number: number,
  draft: QueryDraft,
  meta: Meta,
  summary: string,
  changes: string[],
): Version {
  return {
    id: createId('v'),
    number,
    createdAt: meta.now,
    authorId: meta.user.id,
    summary,
    changes,
    createdWithAi: meta.createdWithAi,
    reviewedBy: meta.createdWithAi ? meta.user.id : undefined,
    draft: finalizeDraft(draft),
  }
}

export interface CreateReportInput extends Meta {
  name: string
  description: string
  module: string
  draft: QueryDraft
  publishTo?: string | null
}

export function createReport(data: DataState, input: CreateReportInput) {
  const queryId = createId('q')
  const reportId = createId('r')
  const query: SavedQuery = {
    id: queryId,
    name: input.name,
    ownerId: input.user.id,
    versions: [newVersion(1, input.draft, input, 'Versão inicial', ['Consulta criada'])],
  }
  const report: Report = {
    id: reportId,
    name: input.name,
    description: input.description,
    module: input.module,
    queryId,
    ownerId: input.user.id,
    visibility: input.publishTo ? 'publicado' : 'pessoal',
    publishedTo: input.publishTo ? [input.publishTo] : [],
    createdWithAi: input.createdWithAi,
    updatedAt: input.now,
  }
  return {
    data: { queries: [...data.queries, query], reports: [...data.reports, report] },
    reportId,
    queryId,
  }
}

export interface SaveVersionInput extends Meta {
  reportId: string
  draft: QueryDraft
  name: string
  description: string
  /** overwrite = altera a consulta usada por todos; fork = cria uma consulta nova só para este relatório. */
  strategy: 'overwrite' | 'fork'
}

export function saveVersion(data: DataState, input: SaveVersionInput) {
  const report = findReport(data, input.reportId)
  if (!report) throw new Error('Relatório não encontrado')
  const query = findQuery(data, report.queryId)
  if (!query) throw new Error('Consulta não encontrada')
  const prev = latestVersion(query)
  const changes = summarizeChanges(prev.draft, finalizeDraft(input.draft))

  let queries: SavedQuery[]
  let queryId = query.id
  if (input.strategy === 'overwrite') {
    const version = newVersion(
      prev.number + 1,
      input.draft,
      input,
      `Versão ${prev.number + 1}`,
      changes,
    )
    queries = data.queries.map((q) =>
      q.id === query.id ? { ...q, versions: [...q.versions, version] } : q,
    )
  } else {
    queryId = createId('q')
    const forked: SavedQuery = {
      id: queryId,
      name: input.name,
      ownerId: input.user.id,
      versions: [
        newVersion(1, input.draft, input, `Nova consulta a partir de "${query.name}"`, changes),
      ],
    }
    queries = [...data.queries, forked]
  }

  const reports = data.reports.map((r) =>
    r.id === report.id
      ? {
          ...r,
          name: input.name,
          description: input.description,
          queryId,
          updatedAt: input.now,
          createdWithAi: r.createdWithAi || input.createdWithAi,
        }
      : r,
  )
  return { data: { queries, reports }, reportId: report.id, queryId, changes }
}

export function publishReport(data: DataState, reportId: string, group: string, now: string) {
  return {
    ...data,
    reports: data.reports.map((r) =>
      r.id === reportId
        ? {
            ...r,
            visibility: 'publicado' as const,
            publishedTo: r.publishedTo.includes(group) ? r.publishedTo : [...r.publishedTo, group],
            updatedAt: now,
          }
        : r,
    ),
  }
}

export interface RestoreInput {
  user: User
  now: string
  queryId: string
  versionId: string
}

/** Restaurar não apaga histórico: cria uma versão nova com o conteúdo da antiga. */
export function restoreVersion(data: DataState, input: RestoreInput) {
  const query = findQuery(data, input.queryId)
  if (!query) throw new Error('Consulta não encontrada')
  const target = query.versions.find((v) => v.id === input.versionId)
  if (!target) throw new Error('Versão não encontrada')
  const prev = latestVersion(query)
  const version: Version = {
    id: createId('v'),
    number: prev.number + 1,
    createdAt: input.now,
    authorId: input.user.id,
    summary: `Restaurada da versão ${target.number}`,
    changes: summarizeChanges(prev.draft, target.draft),
    createdWithAi: false,
    draft: target.draft,
  }
  return {
    data: {
      ...data,
      queries: data.queries.map((q) =>
        q.id === query.id ? { ...q, versions: [...q.versions, version] } : q,
      ),
      reports: data.reports.map((r) =>
        r.queryId === query.id ? { ...r, updatedAt: input.now } : r,
      ),
    },
    version,
  }
}
