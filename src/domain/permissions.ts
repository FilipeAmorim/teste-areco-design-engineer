import { SCHEMA } from './schema'
import type {
  Field,
  FieldId,
  Report,
  Role,
  RoleId,
  Schema,
  SourceId,
  User,
  VisibleSchema,
} from './types'

/**
 * Regras de permissão como funções puras.
 * A UI e o agente consultam estas funções; nenhum dos dois decide permissão por conta própria.
 */

export const GROUPS = ['Comercial', 'Financeiro', 'Logística', 'Diretoria']

export const ROLES: Record<RoleId, Role> = {
  analista: {
    id: 'analista',
    label: 'Analista Comercial',
    sources: ['pedidos', 'itens', 'clientes', 'produtos'],
    sensitiveFields: [],
    publishGroups: [],
    canOverwriteShared: false,
    canEditOthersReports: false,
    canSeeSql: false,
    auditHighlight: false,
  },
  gestor: {
    id: 'gestor',
    label: 'Gestor Comercial',
    sources: ['pedidos', 'itens', 'clientes', 'produtos', 'vendedores'],
    sensitiveFields: ['clientes.limiteCredito', 'vendedores.comissao'],
    publishGroups: ['Comercial'],
    canOverwriteShared: true,
    canEditOthersReports: true,
    canSeeSql: false,
    auditHighlight: false,
  },
  consultora: {
    id: 'consultora',
    label: 'Consultora de Implantação',
    sources: 'all',
    sensitiveFields: 'all',
    publishGroups: 'all',
    canOverwriteShared: true,
    canEditOthersReports: true,
    canSeeSql: true,
    auditHighlight: true,
  },
}

export const USERS: User[] = [
  { id: 'ana', name: 'Ana', role: 'analista', title: 'Analista Comercial', groups: ['Comercial'] },
  {
    id: 'carlos',
    name: 'Carlos',
    role: 'gestor',
    title: 'Gestor Comercial',
    groups: ['Comercial'],
  },
  {
    id: 'julia',
    name: 'Júlia',
    role: 'consultora',
    title: 'Consultora de Implantação',
    groups: ['Implantação'],
  },
]

export function getUser(id: string): User | undefined {
  return USERS.find((u) => u.id === id)
}

export function userName(id: string): string {
  return getUser(id)?.name ?? id
}

export function roleOf(user: User): Role {
  return ROLES[user.role]
}

export function canSeeSource(user: User, sourceId: SourceId): boolean {
  const { sources } = roleOf(user)
  return sources === 'all' || sources.includes(sourceId)
}

export function canSeeField(
  user: User,
  field: Pick<Field, 'id' | 'sourceId' | 'sensitive'>,
): boolean {
  if (!canSeeSource(user, field.sourceId)) return false
  if (!field.sensitive) return true
  const { sensitiveFields } = roleOf(user)
  return sensitiveFields === 'all' || sensitiveFields.includes(field.id)
}

export function canSeeFieldId(
  user: User,
  fieldId: FieldId | string,
  schema: Schema = SCHEMA,
): boolean {
  for (const s of schema.sources) {
    const f = s.fields.find((field) => field.id === fieldId)
    if (f) return canSeeField(user, f)
  }
  return false
}

export function canSeeSql(user: User): boolean {
  return roleOf(user).canSeeSql
}

/** Grupos para os quais a pessoa pode publicar. */
export function publishableGroups(user: User): string[] {
  const { publishGroups } = roleOf(user)
  return publishGroups === 'all' ? [...GROUPS] : [...publishGroups]
}

export function canPublish(user: User, group?: string): boolean {
  const groups = publishableGroups(user)
  if (group === undefined) return groups.length > 0
  return groups.includes(group)
}

export function canEditReport(user: User, report: Pick<Report, 'ownerId'>): boolean {
  return report.ownerId === user.id || roleOf(user).canEditOthersReports
}

export interface OverwriteContext {
  /** Dono da consulta. */
  ownerId: string
  /** Há relatórios de outras pessoas (ou publicados) usando esta consulta? */
  usedByOthers: boolean
}

/**
 * Sobrescrever = alterar a consulta no lugar, afetando todos os relatórios que a usam.
 * Analista só sobrescreve consultas próprias que ninguém mais usa.
 */
export function canOverwrite(user: User, ctx: OverwriteContext): boolean {
  if (!ctx.usedByOthers) return ctx.ownerId === user.id || roleOf(user).canEditOthersReports
  return roleOf(user).canOverwriteShared
}

/** Explicação em linguagem simples para um botão desabilitado. */
export function publishDeniedReason(user: User): string | null {
  if (canPublish(user)) return null
  return `${roleOf(user).label} não pode publicar relatórios para grupos. Salve como pessoal e peça ao seu gestor para publicar.`
}

export function overwriteDeniedReason(user: User, ctx: OverwriteContext): string | null {
  if (canOverwrite(user, ctx)) return null
  return 'Esta consulta é usada por relatórios de outras pessoas. Sua função não pode alterá-la — salve como nova consulta.'
}

/**
 * Esquema que o agente e os seletores da UI recebem: apenas fontes e campos permitidos.
 * Campos bloqueados aparecem só como nome (para que o bloqueio seja explicado), sem tipo,
 * nome técnico ou qualquer dado.
 */
export function visibleSchema(user: User, schema: Schema = SCHEMA): VisibleSchema {
  const restricted: VisibleSchema['restricted'] = []
  const sources = schema.sources.flatMap((s) => {
    const visibleSource = canSeeSource(user, s.id)
    const fields = s.fields.filter((f) => {
      const ok = canSeeField(user, f)
      if (!ok && !f.internal) restricted.push({ id: f.id, label: f.label, sourceLabel: s.label })
      return ok
    })
    return visibleSource ? [{ ...s, fields }] : []
  })
  const ids = new Set(sources.map((s) => s.id))
  const relationships = schema.relationships.filter((r) => ids.has(r.from) && ids.has(r.to))
  return { sources, relationships, restricted }
}
