import { describe, expect, it } from 'vitest'
import { INITIAL_QUERIES, INITIAL_REPORTS } from '../data/fixtures'
import { cloneDraft, fieldBlock, filterBlock } from '../domain/draft'
import { getUser } from '../domain/permissions'
import type { User } from '../domain/types'
import { auditEvent } from './audit'
import {
  createReport,
  findQuery,
  findReport,
  finalizeDraft,
  latestVersion,
  publishReport,
  restoreVersion,
  saveVersion,
  visibleReports,
  type DataState,
} from './operations'
import { appReducer, initialAppState } from './store'

const ana = getUser('ana') as User
const carlos = getUser('carlos') as User
const NOW = '2026-12-01T12:00:00.000Z'
const data = (): DataState => ({ queries: INITIAL_QUERIES, reports: INITIAL_REPORTS })

function carteiraDraft() {
  const q = findQuery(data(), 'q-carteira')
  if (!q) throw new Error('fixture')
  return cloneDraft(latestVersion(q).draft)
}

describe('operações', () => {
  it('cria relatório pessoal com v1 revisada e sem blocos bloqueados', () => {
    const d = carteiraDraft()
    d.fields.push({ ...fieldBlock('clientes.limiteCredito'), locked: true })
    d.fields.push(fieldBlock('clientes.uf', undefined, { origin: 'ai', confidence: 'alta' }))
    const res = createReport(data(), {
      user: ana,
      now: NOW,
      createdWithAi: true,
      name: 'Teste',
      description: '',
      module: 'Vendas',
      draft: d,
    })
    const report = findReport(res.data, res.reportId)
    const v1 = latestVersion(findQuery(res.data, res.queryId)!)
    expect(report?.visibility).toBe('pessoal')
    expect(v1.reviewedBy).toBe('ana')
    expect(v1.draft.fields.some((f) => f.locked)).toBe(false)
    expect(v1.draft.fields.every((f) => f.status !== 'pending')).toBe(true)
  })

  it('fork cria nova consulta e não afeta os outros relatórios', () => {
    const d = carteiraDraft()
    d.filters.push(filterBlock('clientes.uf', 'eq', 'SP'))
    const res = saveVersion(data(), {
      user: carlos,
      now: NOW,
      createdWithAi: false,
      reportId: 'r-carteira',
      draft: d,
      name: 'Carteira de Pedidos',
      description: '',
      strategy: 'fork',
    })
    expect(findReport(res.data, 'r-carteira')?.queryId).not.toBe('q-carteira')
    expect(findReport(res.data, 'r-carteira-saldos')?.queryId).toBe('q-carteira')
    expect(findQuery(res.data, 'q-carteira')?.versions).toHaveLength(2)
  })

  it('overwrite adiciona versão à consulta compartilhada', () => {
    const d = carteiraDraft()
    d.filters.push(filterBlock('clientes.uf', 'eq', 'SP'))
    const res = saveVersion(data(), {
      user: carlos,
      now: NOW,
      createdWithAi: false,
      reportId: 'r-carteira',
      draft: d,
      name: 'Carteira de Pedidos',
      description: '',
      strategy: 'overwrite',
    })
    const q = findQuery(res.data, 'q-carteira')!
    expect(q.versions).toHaveLength(3)
    expect(latestVersion(q).changes).toEqual(['Adicionado: UF é SP'])
  })

  it('restaurar cria versão nova sem apagar histórico', () => {
    const q = findQuery(data(), 'q-carteira')!
    const res = restoreVersion(data(), {
      user: carlos,
      now: NOW,
      queryId: q.id,
      versionId: q.versions[0].id,
    })
    const after = findQuery(res.data, q.id)!
    expect(after.versions).toHaveLength(q.versions.length + 1)
    expect(latestVersion(after).summary).toBe('Restaurada da versão 1')
  })

  it('publicar marca como publicado para o grupo', () => {
    const res = publishReport(data(), 'r-ana-teste', 'Comercial', NOW)
    expect(findReport(res, 'r-ana-teste')).toMatchObject({
      visibility: 'publicado',
      publishedTo: ['Comercial'],
    })
  })

  it('lista de relatórios respeita grupos', () => {
    const ids = visibleReports(INITIAL_REPORTS, ana).map((r) => r.id)
    expect(ids).toContain('r-ana-teste')
    expect(ids).not.toContain('r-receitas')
    expect(ids).not.toContain('r-regiao') // pessoal do Carlos
  })

  it('finalizeDraft remove bloqueados e aceita pendentes', () => {
    const d = carteiraDraft()
    d.fields.push({ ...fieldBlock('clientes.limiteCredito'), locked: true })
    expect(finalizeDraft(d).fields.some((f) => f.locked)).toBe(false)
  })
})

describe('reducer: desfazer', () => {
  it('commit guarda o estado anterior e undo o restaura com evento de auditoria', () => {
    const s0 = initialAppState()
    const created = createReport(s0.data, {
      user: ana,
      now: NOW,
      createdWithAi: false,
      name: 'X',
      description: '',
      module: 'Vendas',
      draft: carteiraDraft(),
    })
    const s1 = appReducer(s0, {
      type: 'commit',
      undoId: 'u1',
      label: 'criação de X',
      data: created.data,
      events: [auditEvent(ana, 'salvamento', 'Criou X')],
    })
    expect(s1.data.reports).toHaveLength(s0.data.reports.length + 1)
    const s2 = appReducer(s1, {
      type: 'undo',
      undoId: 'u1',
      event: auditEvent(ana, 'desfazer', 'Desfez'),
    })
    expect(s2.data).toBe(s0.data)
    expect(s2.audit.map((e) => e.type).slice(-2)).toEqual(['salvamento', 'desfazer'])
    // desfazer de novo não faz nada
    expect(
      appReducer(s2, { type: 'undo', undoId: 'u1', event: auditEvent(ana, 'desfazer', '') }),
    ).toBe(s2)
  })
})
