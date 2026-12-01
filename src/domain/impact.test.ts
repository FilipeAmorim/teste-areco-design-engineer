import { describe, expect, it } from 'vitest'
import { INITIAL_REPORTS } from '../data/fixtures'
import { analyzeImpact, dependentReports, queryUsageCounts, reportsUsingQuery } from './impact'
import { getUser } from './permissions'
import type { Report, User } from './types'

const byId = (id: string) => INITIAL_REPORTS.find((r) => r.id === id) as Report

describe('impact', () => {
  it('lista relatórios que usam a mesma consulta', () => {
    const ids = reportsUsingQuery('q-carteira', INITIAL_REPORTS).map((r) => r.id)
    expect(ids.sort()).toEqual(['r-carteira', 'r-carteira-diretoria', 'r-carteira-saldos'])
  })

  it('dependentes excluem o próprio relatório', () => {
    const deps = dependentReports(byId('r-carteira'), INITIAL_REPORTS)
    expect(deps.map((r) => r.id).sort()).toEqual(['r-carteira-diretoria', 'r-carteira-saldos'])
    expect(dependentReports(byId('r-operador'), INITIAL_REPORTS)).toHaveLength(0)
  })

  it('conta usos por consulta', () => {
    const counts = queryUsageCounts(INITIAL_REPORTS)
    expect(counts.get('q-carteira')).toBe(3)
    expect(counts.get('q-entregas')).toBe(2)
    expect(counts.get('q-ana-teste')).toBe(1)
  })

  it('marca uso por outros quando há relatório de outra pessoa ou publicado', () => {
    const ana = getUser('ana') as User
    expect(analyzeImpact(byId('r-carteira'), INITIAL_REPORTS, ana).usedByOthers).toBe(true)
    expect(analyzeImpact(byId('r-ana-teste'), INITIAL_REPORTS, ana)).toEqual({
      affected: [],
      usedByOthers: false,
    })
  })
})
