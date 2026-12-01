import { describe, expect, it } from 'vitest'
import { emptyDraft, fieldBlock, filterBlock, groupBlock, sortBlock, sourceBlock } from './draft'
import { assertReadOnlySql, queryToSql, stripLiteralsAndComments } from './queryToSql'
import type { QueryDraft } from './types'

function sampleDraft(): QueryDraft {
  const d = emptyDraft()
  d.sources.push(sourceBlock('pedidos'), sourceBlock('itens'), sourceBlock('clientes'))
  d.fields.push(fieldBlock('itens.saldo', 'sum'), fieldBlock('itens.valorTotal', 'sum'))
  d.filters.push(
    filterBlock('pedidos.situacao', 'eq', 'Aberto'),
    filterBlock('itens.dataLimite', 'period', 'mes_atual'),
  )
  d.groups.push(groupBlock('clientes.nome'))
  d.sorts.push(sortBlock('itens.valorTotal', 'desc', 'sum'))
  d.limit = 10
  return d
}

const WRITE = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|MERGE|EXEC|CREATE|GRANT)\b/i

describe('queryToSql', () => {
  it('gera um SELECT com joins pelo relacionamento e WITH(NOLOCK)', () => {
    const sql = queryToSql(sampleDraft())
    const body = stripLiteralsAndComments(sql).trim()
    expect(body.startsWith('SELECT TOP 10')).toBe(true)
    expect(sql).toContain('FROM It_Pedido I WITH(NOLOCK)')
    expect(sql).toContain('INNER JOIN Pedidos P WITH(NOLOCK) ON P.Num_Pedido = I.Num_Pedido')
    expect(sql).toContain('INNER JOIN Entidade C WITH(NOLOCK) ON C.Cod_Entidade = P.Cod_Entidade')
    expect(sql).toContain("P.Situacao = 'Aberto'")
    expect(sql).toContain("I.Data_Limite_Entrega BETWEEN '2026-12-01' AND '2026-12-31'")
    expect(sql).toContain('GROUP BY C.Nome')
    expect(sql).toContain('ORDER BY SUM((I.Quantidade * I.Preco_Unitario)) DESC')
  })

  it('nunca gera comandos de escrita', () => {
    const sql = queryToSql(sampleDraft())
    expect(WRITE.test(stripLiteralsAndComments(sql))).toBe(false)
  })

  it('escapa valores maliciosos dentro de literais', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('clientes.nome'))
    d.filters.push(filterBlock('clientes.nome', 'contains', "x'; DROP TABLE Entidade; --"))
    const sql = queryToSql(d)
    expect(sql).toContain("'%x''; DROP TABLE Entidade; --%'")
    const structure = stripLiteralsAndComments(sql)
    expect(structure).not.toContain(';')
    expect(WRITE.test(structure)).toBe(false)
  })

  it('escapa rótulos de coluna', () => {
    const d = emptyDraft()
    d.fields.push({ ...fieldBlock('clientes.nome'), label: 'a] ; DELETE FROM x --' })
    const sql = queryToSql(d)
    expect(WRITE.test(stripLiteralsAndComments(sql))).toBe(false)
  })

  it('ignora blocos bloqueados', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('clientes.nome'), {
      ...fieldBlock('clientes.limiteCredito'),
      locked: true,
    })
    const sql = queryToSql(d)
    expect(sql).not.toContain('Limite_Credito')
  })

  it('assertReadOnlySql rejeita instruções de escrita', () => {
    expect(() => assertReadOnlySql('DELETE FROM Pedidos')).toThrow()
    expect(() => assertReadOnlySql('SELECT 1; DROP TABLE Pedidos')).toThrow()
    expect(() => assertReadOnlySql('SELECT * FROM Pedidos -- comentário')).not.toThrow()
  })
})
