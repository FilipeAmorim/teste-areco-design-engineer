import { describe, expect, it } from 'vitest'
import {
  canEditReport,
  canOverwrite,
  canPublish,
  canSeeFieldId,
  canSeeSql,
  getUser,
  publishableGroups,
  visibleSchema,
} from './permissions'
import { SCHEMA } from './schema'
import type { User } from './types'

const ana = getUser('ana') as User
const carlos = getUser('carlos') as User
const julia = getUser('julia') as User

describe('campos sensíveis por persona', () => {
  const cases: [string, User, string, boolean][] = [
    ['Ana', ana, 'clientes.limiteCredito', false],
    ['Ana', ana, 'clientes.documento', false],
    ['Ana', ana, 'vendedores.comissao', false],
    ['Carlos', carlos, 'clientes.limiteCredito', true],
    ['Carlos', carlos, 'clientes.documento', false],
    ['Carlos', carlos, 'vendedores.comissao', true],
    ['Júlia', julia, 'clientes.limiteCredito', true],
    ['Júlia', julia, 'clientes.documento', true],
    ['Júlia', julia, 'vendedores.comissao', true],
  ]
  it.each(cases)('%s vê %s? → %s', (_name, user, fieldId, expected) => {
    expect(canSeeFieldId(user, fieldId)).toBe(expected)
  })

  it('campos comuns são visíveis para quem vê a fonte', () => {
    expect(canSeeFieldId(ana, 'clientes.nome')).toBe(true)
    expect(canSeeFieldId(ana, 'vendedores.nome')).toBe(false)
    expect(canSeeFieldId(carlos, 'vendedores.nome')).toBe(true)
    expect(canSeeFieldId(carlos, 'historico.valor')).toBe(false)
    expect(canSeeFieldId(julia, 'historico.valor')).toBe(true)
  })

  it('campo inexistente nunca é visível', () => {
    expect(canSeeFieldId(julia, 'clientes.senha')).toBe(false)
  })
})

describe('publicar', () => {
  it('Ana não publica para nenhum grupo', () => {
    expect(canPublish(ana)).toBe(false)
    expect(canPublish(ana, 'Comercial')).toBe(false)
    expect(publishableGroups(ana)).toEqual([])
  })
  it('Carlos publica só para Comercial', () => {
    expect(canPublish(carlos, 'Comercial')).toBe(true)
    expect(canPublish(carlos, 'Financeiro')).toBe(false)
  })
  it('Júlia publica para qualquer grupo', () => {
    expect(canPublish(julia, 'Financeiro')).toBe(true)
    expect(canPublish(julia, 'Diretoria')).toBe(true)
  })
})

describe('sobrescrever e editar', () => {
  it('Ana não sobrescreve consulta usada por outros', () => {
    expect(canOverwrite(ana, { ownerId: 'julia', usedByOthers: true })).toBe(false)
    expect(canOverwrite(ana, { ownerId: 'ana', usedByOthers: true })).toBe(false)
  })
  it('Ana sobrescreve apenas consulta própria que ninguém mais usa', () => {
    expect(canOverwrite(ana, { ownerId: 'ana', usedByOthers: false })).toBe(true)
    expect(canOverwrite(ana, { ownerId: 'carlos', usedByOthers: false })).toBe(false)
  })
  it('Carlos e Júlia podem sobrescrever (a UI exige confirmação)', () => {
    expect(canOverwrite(carlos, { ownerId: 'julia', usedByOthers: true })).toBe(true)
    expect(canOverwrite(julia, { ownerId: 'carlos', usedByOthers: true })).toBe(true)
  })
  it('Ana edita apenas relatórios próprios', () => {
    expect(canEditReport(ana, { ownerId: 'ana' })).toBe(true)
    expect(canEditReport(ana, { ownerId: 'julia' })).toBe(false)
    expect(canEditReport(carlos, { ownerId: 'julia' })).toBe(true)
  })
  it('só a consultora vê SQL', () => {
    expect(canSeeSql(ana)).toBe(false)
    expect(canSeeSql(carlos)).toBe(false)
    expect(canSeeSql(julia)).toBe(true)
  })
})

describe('visibleSchema', () => {
  it('Ana não recebe fontes nem campos não permitidos', () => {
    const schema = visibleSchema(ana)
    expect(schema.sources.map((s) => s.id).sort()).toEqual([
      'clientes',
      'itens',
      'pedidos',
      'produtos',
    ])
    const fields = schema.sources.flatMap((s) => s.fields.map((f) => f.id))
    expect(fields).not.toContain('clientes.limiteCredito')
    expect(fields).not.toContain('clientes.documento')
  })
  it('campos bloqueados aparecem só como nome, sem detalhes técnicos', () => {
    const schema = visibleSchema(ana)
    const limite = schema.restricted.find((r) => r.id === 'clientes.limiteCredito')
    expect(limite).toEqual({
      id: 'clientes.limiteCredito',
      label: 'Limite de crédito',
      sourceLabel: 'Clientes',
    })
    expect(JSON.stringify(schema.restricted)).not.toContain('Limite_Credito')
  })
  it('relacionamentos só entre fontes visíveis', () => {
    const schema = visibleSchema(ana)
    const ids = new Set(schema.sources.map((s) => s.id))
    for (const r of schema.relationships) {
      expect(ids.has(r.from) && ids.has(r.to)).toBe(true)
    }
  })
  it('Júlia recebe o esquema completo', () => {
    const schema = visibleSchema(julia)
    expect(schema.sources).toHaveLength(SCHEMA.sources.length)
    expect(schema.restricted).toHaveLength(0)
  })
})
