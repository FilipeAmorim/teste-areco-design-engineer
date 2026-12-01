import { describe, expect, it } from 'vitest'
import { emptyDraft, fieldBlock } from '../domain/draft'
import { builderReducer, initialBuilderState, type BuilderState } from './builder'

const message = { id: 'm', role: 'agent' as const, text: '' }

function propose(state: BuilderState, suggestedName: string, mode: 'new' | 'refine' = 'new') {
  const draft = emptyDraft()
  draft.fields.push(fieldBlock('pedidos.numero'))
  return builderReducer(state, {
    type: 'agent_proposal',
    mode,
    message,
    draft,
    diff: null,
    suggestedName,
  })
}

const fresh = () => builderReducer(initialBuilderState(), { type: 'new' })

describe('nome do relatório no construtor', () => {
  it('(a) proposta nova troca o nome quando a pessoa não o editou', () => {
    let s = propose(fresh(), 'Pedidos em aberto por cliente')
    expect(s.name).toBe('Pedidos em aberto por cliente')
    s = propose(s, 'Vendas por vendedor com comissão')
    expect(s.name).toBe('Vendas por vendedor com comissão')
    expect(s.nameEditedByUser).toBe(false)
  })

  it('(b) proposta nova não troca o nome editado pela pessoa', () => {
    let s = propose(fresh(), 'Pedidos em aberto por cliente')
    s = builderReducer(s, { type: 'rename', name: 'Minha carteira' })
    expect(s.nameEditedByUser).toBe(true)
    s = propose(s, 'Vendas por vendedor com comissão')
    expect(s.name).toBe('Minha carteira')
  })

  it('(c) refinamento não troca o nome', () => {
    let s = propose(fresh(), 'Pedidos em aberto por cliente')
    s = propose(s, 'Outro nome qualquer', 'refine')
    expect(s.name).toBe('Pedidos em aberto por cliente')
  })

  it('(d) desfazer a proposta nova restaura o rascunho e o nome anteriores', () => {
    const s1 = propose(fresh(), 'Pedidos em aberto por cliente')
    const s2 = propose(s1, 'Vendas por vendedor com comissão')
    const s3 = builderReducer(s2, {
      type: 'restore_proposal',
      draft: s1.draft,
      name: s1.name,
      nameEditedByUser: s1.nameEditedByUser,
    })
    expect(s3.name).toBe('Pedidos em aberto por cliente')
    expect(s3.draft).toBe(s1.draft)
    expect(s3.nameEditedByUser).toBe(false)
  })

  it('relatório existente aberto mantém o nome mesmo com proposta nova', () => {
    let s = builderReducer(initialBuilderState(), {
      type: 'open',
      reportId: 'r-carteira',
      draft: emptyDraft(),
      name: 'Carteira de Pedidos',
      description: '',
      module: 'Vendas',
      createdWithAi: false,
    })
    expect(s.nameEditedByUser).toBe(true)
    s = propose(s, 'Top 10 produtos mais vendidos')
    expect(s.name).toBe('Carteira de Pedidos')
  })
})
