import { describe, expect, it } from 'vitest'
import { periodRange } from '../domain/dates'
import { queryToSql } from '../domain/queryToSql'
import { runQuery } from '../domain/runQuery'
import { DATASET, DATASET_COUNTS, INITIAL_QUERIES, INITIAL_REPORTS } from './fixtures'

describe('dados fictícios', () => {
  it('têm os volumes esperados', () => {
    expect(DATASET_COUNTS.pedidos).toBe(300)
    expect(DATASET_COUNTS.itens).toBeGreaterThan(750)
    expect(DATASET_COUNTS.itens).toBeLessThan(1050)
    expect(DATASET_COUNTS.clientes).toBe(40)
    expect(DATASET_COUNTS.produtos).toBe(60)
    expect(DATASET_COUNTS.vendedores).toBe(8)
  })

  it('pedidos estão nos últimos 6 meses da data de referência', () => {
    const [start] = periodRange('ultimos_6_meses')
    for (const p of DATASET.pedidos) {
      expect(String(p.data) >= start && String(p.data) <= '2026-12-01').toBe(true)
    }
  })

  it('há pedidos em aberto com entrega no mês de referência (roteiro principal)', () => {
    const [start, end] = periodRange('mes_atual')
    const abertos = new Set(
      DATASET.pedidos.filter((p) => p.situacao === 'Aberto').map((p) => p.numero),
    )
    const items = DATASET.itens.filter(
      (i) =>
        abertos.has(i.pedidoNumero) && String(i.dataLimite) >= start && String(i.dataLimite) <= end,
    )
    expect(items.length).toBeGreaterThan(20)
  })

  it('documentos são sempre mascarados', () => {
    for (const c of DATASET.clientes) expect(c.documento).toBe('**.***.***/0001-**')
  })

  it('todas as consultas pré-existentes executam e geram SQL de leitura', () => {
    for (const q of INITIAL_QUERIES) {
      const draft = q.versions[q.versions.length - 1].draft
      expect(() => runQuery(draft, DATASET)).not.toThrow()
      expect(queryToSql(draft)).toMatch(/SELECT/)
    }
  })

  it('todo relatório aponta para uma consulta existente', () => {
    const ids = new Set(INITIAL_QUERIES.map((q) => q.id))
    for (const r of INITIAL_REPORTS) expect(ids.has(r.queryId)).toBe(true)
    expect(INITIAL_REPORTS.length).toBeGreaterThanOrEqual(15)
  })
})
