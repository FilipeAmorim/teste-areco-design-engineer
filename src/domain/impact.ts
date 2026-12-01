import type { Report, User } from './types'

/**
 * Análise de impacto: quais relatórios dependem de cada consulta.
 * Editar uma consulta compartilhada altera todos os relatórios que a usam.
 */

export function reportsUsingQuery(queryId: string, reports: Report[]): Report[] {
  return reports.filter((r) => r.queryId === queryId)
}

/** Outros relatórios que usam a mesma consulta deste relatório. */
export function dependentReports(
  report: Pick<Report, 'id' | 'queryId'>,
  reports: Report[],
): Report[] {
  return reports.filter((r) => r.queryId === report.queryId && r.id !== report.id)
}

export function queryUsageCounts(reports: Report[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const r of reports) counts.set(r.queryId, (counts.get(r.queryId) ?? 0) + 1)
  return counts
}

export interface ImpactAnalysis {
  /** Relatórios afetados além do que está sendo editado. */
  affected: Report[]
  /** Algum afetado é de outra pessoa ou está publicado? */
  usedByOthers: boolean
}

export function analyzeImpact(
  report: Pick<Report, 'id' | 'queryId'>,
  reports: Report[],
  user: User,
): ImpactAnalysis {
  const affected = dependentReports(report, reports)
  const usedByOthers = affected.some((r) => r.ownerId !== user.id || r.visibility === 'publicado')
  return { affected, usedByOthers }
}
