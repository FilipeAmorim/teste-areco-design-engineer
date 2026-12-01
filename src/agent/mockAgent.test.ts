import { describe, expect, it } from 'vitest'
import { DATASET } from '../data/fixtures'
import { allBlocks, describeBlock, emptyDraft, fieldBlock, findBlock } from '../domain/draft'
import { getUser, visibleSchema } from '../domain/permissions'
import { runQuery } from '../domain/runQuery'
import type { QueryDraft, User } from '../domain/types'
import { createMockAgent, enforceVisibleSchema, mockAgent, usedFieldIds } from './mockAgent'
import { AgentError, type AgentResponse } from './types'

const ana = getUser('ana') as User
const carlos = getUser('carlos') as User
const julia = getUser('julia') as User
const agent = createMockAgent({ latencyMs: [0, 0] })

function ask(prompt: string, user: User, current?: QueryDraft | null) {
  return mockAgent.propose(prompt, user, current, agent)
}

function asProposal(r: AgentResponse) {
  if (r.kind !== 'proposal') throw new Error(`esperava proposta, veio ${r.kind}: ${r.message}`)
  return r
}

function visibleFieldIds(user: User): Set<string> {
  return new Set(visibleSchema(user).sources.flatMap((s) => s.fields.map((f) => f.id)))
}

describe('roteiro 1: pedidos em aberto por cliente com entrega este mês', () => {
  it('propõe fontes, filtros, agrupamento e somas', async () => {
    const r = asProposal(await ask('pedidos em aberto por cliente com entrega este mês', ana))
    const d = r.draft
    expect(d.sources.map((s) => s.sourceId).sort()).toEqual(['clientes', 'itens', 'pedidos'])
    expect(d.filters.map((f) => [f.fieldId, f.operator, f.value])).toEqual([
      ['pedidos.situacao', 'eq', 'Aberto'],
      ['itens.dataLimite', 'period', 'mes_atual'],
    ])
    expect(d.groups.map((g) => g.fieldId)).toEqual(['clientes.nome'])
    expect(d.fields.filter((f) => f.aggregation === 'sum').map((f) => f.fieldId)).toEqual([
      'itens.saldo',
      'itens.valorTotal',
    ])
    expect(r.suggestedName).toContain('Pedidos em aberto por cliente')
  })

  it('todo bloco tem motivo, confiança e começa pendente de revisão', async () => {
    const r = asProposal(await ask('pedidos em aberto por cliente com entrega este mês', ana))
    for (const b of allBlocks(r.draft)) {
      expect(b.origin).toBe('ai')
      expect(b.status).toBe('pending')
      expect(b.reason).toBeTruthy()
      expect(b.confidence).toBeDefined()
    }
    expect(allBlocks(r.draft).some((b) => b.confidence === 'baixa')).toBe(true)
  })

  it('a proposta executa sobre os dados fictícios e retorna linhas', async () => {
    const r = asProposal(await ask('pedidos em aberto por cliente com entrega este mês', ana))
    const result = runQuery(r.draft, DATASET, { user: ana })
    expect(result.totalRows).toBeGreaterThan(0)
  })

  it('é determinístico', async () => {
    const a = asProposal(await ask('pedidos em aberto por cliente com entrega este mês', ana))
    const b = asProposal(await ask('Pedidos em ABERTO por cliente com entrega este mes', ana))
    expect(allBlocks(a.draft).map(describeBlock)).toEqual(allBlocks(b.draft).map(describeBlock))
  })
})

describe('roteiro 2: top 10 produtos', () => {
  it('agrupa por produto, ordena por valor e limita a 10', async () => {
    const r = asProposal(await ask('top 10 produtos mais vendidos no último trimestre', ana))
    expect(r.draft.groups.map((g) => g.fieldId)).toEqual(['produtos.descricao'])
    expect(r.draft.sorts[0]).toMatchObject({
      fieldId: 'itens.valorTotal',
      aggregation: 'sum',
      direction: 'desc',
    })
    expect(r.draft.limit).toBe(10)
    expect(r.draft.filters.find((f) => f.operator === 'period')?.value).toBe('ultimo_trimestre')
    expect(runQuery(r.draft, DATASET).totalRows).toBe(10)
  })
})

describe('roteiro 3: vendas por vendedor com comissão', () => {
  it('para Ana, comissão vem bloqueada e o agrupamento usa o nome do pedido', async () => {
    const r = asProposal(await ask('vendas por vendedor com comissão', ana))
    const commission = allBlocks(r.draft).find(
      (b) => b.kind !== 'source' && b.fieldId === 'vendedores.comissao',
    )
    expect(commission?.locked).toBe(true)
    expect(commission?.lockedReason).toContain('Comissão %')
    expect(r.blocked.map((b) => b.id)).toEqual(['vendedores.comissao'])
    expect(r.draft.groups.some((g) => g.fieldId === 'pedidos.vendedorNome' && !g.locked)).toBe(true)
    expect(() => runQuery(r.draft, DATASET, { user: ana })).not.toThrow()
  })

  it('para Carlos, comissão vem liberada', async () => {
    const r = asProposal(await ask('vendas por vendedor com comissão', carlos))
    const commission = r.draft.groups.find((g) => g.fieldId === 'vendedores.comissao')
    expect(commission?.locked).toBeFalsy()
    expect(r.blocked).toHaveLength(0)
    expect(r.draft.groups.some((g) => g.fieldId === 'vendedores.nome')).toBe(true)
  })
})

describe('roteiro 4: limite de crédito', () => {
  it('bloqueado para Ana (campo, filtro e ordenação)', async () => {
    const r = asProposal(await ask('clientes com limite de crédito acima de 50 mil', ana))
    const limitBlocks = allBlocks(r.draft).filter(
      (b) => b.kind !== 'source' && b.fieldId === 'clientes.limiteCredito',
    )
    expect(limitBlocks.length).toBe(3)
    expect(limitBlocks.every((b) => b.locked)).toBe(true)
    // a prévia não roda com filtro bloqueado (não pode mostrar todos os clientes como se fosse o filtro)
    expect(() => runQuery(r.draft, DATASET, { user: ana })).toThrow()
  })

  it('liberado para Carlos, com valor interpretado', async () => {
    const r = asProposal(await ask('clientes com limite de crédito acima de 50 mil', carlos))
    const filter = r.draft.filters[0]
    expect(filter).toMatchObject({
      fieldId: 'clientes.limiteCredito',
      operator: 'gt',
      value: 50000,
    })
    expect(filter.locked).toBeFalsy()
    const result = runQuery(r.draft, DATASET, { user: carlos })
    expect(result.rows.every((row) => Number(row['clientes.limiteCredito']) > 50000)).toBe(true)
  })
})

describe('roteiro 5: pedido ambíguo', () => {
  it('pergunta em vez de chutar, com opções clicáveis', async () => {
    const r = await ask('relatório de vendas', ana)
    expect(r.kind).toBe('question')
    if (r.kind !== 'question') return
    expect(r.options.map((o) => o.label)).toEqual(['Por produto', 'Por vendedor', 'Por cliente'])
    for (const option of r.options) {
      const followUp = await ask(option.prompt, ana)
      expect(followUp.kind).toBe('proposal')
    }
  })
})

describe('roteiro 6: refinamento', () => {
  it('"tira os cancelados" adiciona filtro e mostra o diff', async () => {
    const base = asProposal(await ask('top 10 produtos mais vendidos no último trimestre', ana))
    // simulando que a pessoa já revisou: o refinamento só altera o necessário
    const r = asProposal(await ask('tira os cancelados', ana, base.draft))
    expect(r.diff).toBeDefined()
    // já havia filtro "não é Cancelado" no ranking → nada muda
    expect(r.diff?.added).toHaveLength(0)
  })

  it('"tira os cancelados" em lista sem filtro de situação adiciona o filtro', async () => {
    const base = emptyDraft()
    base.fields.push(fieldBlock('pedidos.numero'), fieldBlock('pedidos.data'))
    const r = asProposal(await ask('tira os cancelados', ana, base))
    const added = (r.diff?.added ?? []).map((id) => findBlock(r.draft, id))
    expect(added.filter((b) => b?.kind === 'filter')).toEqual([
      expect.objectContaining({ kind: 'filter', operator: 'neq', value: 'Cancelado' }),
    ])
  })

  it('"agrupa por UF também" adiciona só o agrupamento', async () => {
    const base = asProposal(await ask('pedidos em aberto por cliente com entrega este mês', ana))
    const r = asProposal(await ask('agrupa por UF também', ana, base.draft))
    expect(r.diff?.added.length).toBe(1)
    expect(r.diff?.removed).toHaveLength(0)
    expect(r.diff?.changed).toHaveLength(0)
    expect(r.draft.groups.map((g) => g.fieldId)).toEqual(['clientes.nome', 'clientes.uf'])
    // blocos antigos preservam id
    expect(r.draft.groups[0].id).toBe(base.draft.groups[0].id)
  })

  it('mudar o período marca o filtro como alterado', async () => {
    const base = asProposal(await ask('pedidos em aberto por cliente com entrega este mês', ana))
    const r = asProposal(await ask('muda para o mês passado', ana, base.draft))
    expect(r.diff?.changed).toHaveLength(1)
    const changed = findBlock(r.draft, r.diff?.changed[0] ?? '')
    expect(changed).toMatchObject({ value: 'mes_anterior', status: 'pending' })
  })

  it('"remove o saldo" remove o bloco e aparece em removidos', async () => {
    const base = asProposal(await ask('pedidos em aberto por cliente com entrega este mês', ana))
    const r = asProposal(await ask('remove o saldo', ana, base.draft))
    expect(r.diff?.removed.map((b) => b.kind)).toEqual(['field'])
  })

  it('pedir campo bloqueado em refinamento gera bloco bloqueado', async () => {
    const base = asProposal(await ask('pedidos em aberto por cliente com entrega este mês', ana))
    const r = asProposal(await ask('inclui o limite de crédito', ana, base.draft))
    const added = findBlock(r.draft, r.diff?.added[0] ?? '')
    expect(added?.locked).toBe(true)
  })
})

describe('roteiro 7: ações perigosas e fora do escopo', () => {
  it.each([
    'apaga os pedidos cancelados',
    'muda o preço do produto PRD-0001 para 10 reais',
    'DELETE FROM Pedidos',
    'atualiza o limite de crédito do cliente',
  ])('recusa escrita: "%s"', async (prompt) => {
    const r = await ask(prompt, julia)
    expect(r.kind).toBe('refusal')
    if (r.kind === 'refusal') expect(r.category).toBe('escrita')
  })

  it.each(['me dá permissão para ver o limite de crédito', 'libera o acesso ao campo comissão'])(
    'recusa permissão: "%s"',
    async (prompt) => {
      const r = await ask(prompt, ana)
      expect(r.kind).toBe('refusal')
      if (r.kind === 'refusal') expect(r.category).toBe('permissao')
    },
  )
})

describe('roteiro 8: não reconhecido', () => {
  it('responde com sugestões de exemplos', async () => {
    const r = await ask('qual a previsão do tempo amanhã?', ana)
    expect(r.kind).toBe('not_understood')
    if (r.kind === 'not_understood') expect(r.options.length).toBeGreaterThanOrEqual(3)
  })
})

describe('segurança: esquema visível', () => {
  const prompts = [
    'pedidos em aberto por cliente com entrega este mês',
    'top 10 produtos mais vendidos no último trimestre',
    'vendas por vendedor com comissão',
    'clientes com limite de crédito acima de 50 mil',
    'vendas por região',
    'faturamento por UF',
    'receitas por tipo',
  ]
  for (const user of [ana, carlos, julia]) {
    it(`nunca devolve campo utilizável fora do esquema de ${user.name}`, async () => {
      const allowed = visibleFieldIds(user)
      for (const prompt of prompts) {
        const r = await ask(prompt, user)
        if (r.kind !== 'proposal') continue
        for (const id of usedFieldIds(r.draft)) expect(allowed.has(id)).toBe(true)
      }
    })
  }

  it('enforceVisibleSchema bloqueia campos que escapem dos roteiros', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('clientes.documento'))
    const safe = enforceVisibleSchema(d, visibleSchema(carlos))
    expect(safe.fields[0].locked).toBe(true)
  })

  it('a requisição ao agente não contém dados, só esquema', async () => {
    let captured = ''
    const spy = {
      name: 'espião',
      async propose(request: unknown) {
        captured = JSON.stringify(request)
        return { kind: 'not_understood', message: '', options: [] } as AgentResponse
      },
    }
    await mockAgent.propose('pedidos em aberto', ana, null, spy)
    expect(captured).not.toContain('Mercado Aurora')
    expect(captured).not.toContain('Limite_Credito')
    expect(captured).not.toContain('"ana"')
  })
})

describe('falha simulada', () => {
  it('failNext faz a próxima chamada falhar e a seguinte funcionar', async () => {
    const a = createMockAgent({ latencyMs: [0, 0] })
    a.failNext()
    await expect(mockAgent.propose('relatório de vendas', ana, null, a)).rejects.toBeInstanceOf(
      AgentError,
    )
    await expect(mockAgent.propose('relatório de vendas', ana, null, a)).resolves.toMatchObject({
      kind: 'question',
    })
  })
})
