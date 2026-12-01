import { roleOf } from '../domain/permissions'
import type { AuditEvent, AuditType, User } from '../domain/types'

export const AUDIT_LABELS: Record<AuditType, string> = {
  proposta_gerada: 'Proposta gerada pela IA',
  bloco_aceito: 'Bloco aceito',
  bloco_editado: 'Bloco editado',
  bloco_removido: 'Bloco removido',
  bloco_adicionado: 'Bloco adicionado manualmente',
  campo_bloqueado: 'Tentativa de usar campo bloqueado',
  solicitacao_acesso: 'Solicitação de acesso',
  salvamento: 'Salvamento',
  publicacao: 'Publicação',
  sobrescrita: 'Sobrescrita de consulta compartilhada',
  desfazer: 'Desfazer',
  restauracao: 'Restauração de versão',
  recusa_acao_perigosa: 'Ação perigosa recusada',
  falha_agente: 'Falha do assistente',
  troca_persona: 'Troca de persona (demonstração)',
}

/** Tipos que representam risco e merecem destaque visual mesmo para quem não é consultora. */
export const SENSITIVE_AUDIT_TYPES: AuditType[] = [
  'campo_bloqueado',
  'solicitacao_acesso',
  'sobrescrita',
  'recusa_acao_perigosa',
]

let seq = 0

export function nowIso(): string {
  return new Date().toISOString()
}

export function auditEvent(
  user: User,
  type: AuditType,
  description: string,
  extra: { reportId?: string; at?: string } = {},
): AuditEvent {
  seq += 1
  return {
    id: `a-${Date.now().toString(36)}-${seq}`,
    at: extra.at ?? nowIso(),
    userId: user.id,
    type,
    description,
    highlighted: roleOf(user).auditHighlight,
    reportId: extra.reportId,
  }
}
