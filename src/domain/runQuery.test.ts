import { describe, expect, it } from 'vitest'
import { emptyDraft, fieldBlock, filterBlock, groupBlock, sortBlock, sourceBlock } from './draft'
import { QueryError } from './joins'
import { getUser } from './permissions'
import { columnKey, runQuery, type Dataset } from './runQuery'
import type { User } from './types'

const pedido = (numero: number, data: string, situacao: string, clienteCodigo: number) => ({
  numero,
  data,
  situacao,
  empresa: 'Matriz',
  vendedorNome: 'V1',
  clienteCodigo,
  vendedorCodigo: 1,
})

const item = (
  id: number,
  pedidoNumero: number,
  produtoCodigo: string,
  quantidade: number,
  saldo: number,
  valorTotal: number,
  dataLimite: string,
) => ({
  id,
  pedidoNumero,
  produtoCodigo,
  quantidade,
  saldo,
  precoUnitario: valorTotal / quantidade,
  valorTotal,
  dataLimite,
})

const data: Dataset = {
  pedidos: [
    pedido(1, '2026-11-10', 'Aberto', 10),
    pedido(2, '2026-11-15', 'Cancelado', 20),
    pedido(3, '2026-09-01', 'Aberto', 20),
  ],
  itens: [
    item(1, 1, 'A', 2, 2, 20, '2026-12-05'),
    item(2, 1, 'B', 1, 1, 50, '2026-12-20'),
    item(3, 2, 'A', 5, 0, 50, '2026-12-10'),
    item(4, 3, 'B', 3, 3, 150, '2026-10-01'),
  ],
  clientes: [
    { codigo: 10, nome: 'Cliente Alfa', uf: 'SP', limiteCredito: 1000 },
    { codigo: 20, nome: 'Cliente Beta', uf: 'PR', limiteCredito: 90000 },
  ],
  produtos: [
    { codigo: 'A', descricao: 'Produto A', grupo: 'Limpeza' },
    { codigo: 'B', descricao: 'Produto B', grupo: 'Escritório' },
  ],
  vendedores: [{ codigo: 1, nome: 'V1', regiao: 'Sul', comissao: 3 }],
  historico: [],
}

describe('runQuery', () => {
  it('lista campos sem agrupamento, com filtro e ordenação', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('pedidos.numero'), fieldBlock('clientes.nome'))
    d.filters.push(filterBlock('pedidos.situacao', 'eq', 'Aberto'))
    d.sorts.push(sortBlock('pedidos.numero', 'desc'))
    const r = runQuery(d, data)
    expect(r.rows.map((x) => x['pedidos.numero'])).toEqual([3, 1])
    expect(r.rows[0]['clientes.nome']).toBe('Cliente Beta')
  })

  it('filtra por período relativo à data de referência (dez/2026)', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('itens.quantidade'))
    d.filters.push(filterBlock('itens.dataLimite', 'period', 'mes_atual'))
    expect(runQuery(d, data).totalRows).toBe(3)
  })

  it('agrupa, soma, ordena e limita', () => {
    const d = emptyDraft()
    d.sources.push(sourceBlock('itens'), sourceBlock('pedidos'), sourceBlock('clientes'))
    d.fields.push(fieldBlock('itens.valorTotal', 'sum'), fieldBlock('itens.saldo', 'sum'))
    d.filters.push(filterBlock('pedidos.situacao', 'neq', 'Cancelado'))
    d.groups.push(groupBlock('clientes.nome'))
    d.sorts.push(sortBlock('itens.valorTotal', 'desc', 'sum'))
    const r = runQuery(d, data)
    const valor = columnKey('itens.valorTotal', 'sum')
    const saldo = columnKey('itens.saldo', 'sum')
    expect(r.rows).toEqual([
      { 'clientes.nome': 'Cliente Beta', [valor]: 150, [saldo]: 3 },
      { 'clientes.nome': 'Cliente Alfa', [valor]: 70, [saldo]: 3 },
    ])
    expect(r.totals[valor]).toBe(220)

    d.limit = 1
    expect(runQuery(d, data).rows).toHaveLength(1)
  })

  it('quantidade conta valores distintos', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('pedidos.numero', 'count'))
    d.groups.push(groupBlock('produtos.descricao'))
    const r = runQuery(d, data)
    const a = r.rows.find((x) => x['produtos.descricao'] === 'Produto A')
    expect(a?.['count:pedidos.numero']).toBe(2)
  })

  it('avisa sobre campo sem resumo em relatório agrupado', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('itens.saldo'), fieldBlock('itens.valorTotal', 'sum'))
    d.groups.push(groupBlock('pedidos.empresa'))
    const r = runQuery(d, data)
    expect(r.warnings).toHaveLength(1)
    expect(r.columns.map((c) => c.key)).not.toContain('itens.saldo')
  })

  it('recusa filtro bloqueado em vez de ignorá-lo silenciosamente', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('clientes.nome'))
    d.filters.push({ ...filterBlock('clientes.limiteCredito', 'gt', 50000), locked: true })
    expect(() => runQuery(d, data)).toThrow(QueryError)
  })

  it('recusa campo não permitido para a persona (defesa em profundidade)', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('clientes.limiteCredito'))
    expect(() => runQuery(d, data, { user: getUser('ana') as User })).toThrow(QueryError)
    expect(() => runQuery(d, data, { user: getUser('carlos') as User })).not.toThrow()
  })

  it('erro amigável para fontes que não se combinam', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('itens.saldo'), fieldBlock('historico.valor'))
    expect(() => runQuery(d, data)).toThrow(/Não há como combinar/)
  })
})
