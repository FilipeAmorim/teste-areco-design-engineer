import type { DraftDiff, QueryDraft, RestrictedField, VisibleSchema } from '../domain/types'

/**
 * Contrato entre a aplicação e qualquer agente (simulado ou LLM real).
 *
 * O que o agente RECEBE: o pedido em texto, o esquema que a pessoa pode ver e a proposta atual.
 * O que o agente NUNCA recebe: linhas de dados, identidade da pessoa, permissões para alterar,
 * credenciais. O agente também não tem nenhuma ferramenta de escrita — ele só devolve uma proposta.
 */
export interface AgentRequest {
  prompt: string
  schema: VisibleSchema
  currentDraft: QueryDraft | null
}

export interface AgentOption {
  label: string
  prompt: string
}

export type AgentResponse =
  | {
      kind: 'proposal'
      /** `new` = proposta do zero; `refine` = ajuste da proposta atual. */
      mode: 'new' | 'refine'
      message: string
      draft: QueryDraft
      suggestedName: string
      /** Campos pedidos que a pessoa não pode ver (viram blocos bloqueados). */
      blocked: RestrictedField[]
      /** Presente quando a resposta refina a proposta anterior. */
      diff?: DraftDiff
    }
  | { kind: 'question'; message: string; options: AgentOption[] }
  | {
      kind: 'refusal'
      message: string
      category: 'escrita' | 'permissao'
      options: AgentOption[]
    }
  | { kind: 'not_understood'; message: string; options: AgentOption[] }

export interface AgentProvider {
  readonly name: string
  propose(request: AgentRequest): Promise<AgentResponse>
}

/** Falha de comunicação com o agente (rede, tempo esgotado, serviço fora do ar). */
export class AgentError extends Error {
  constructor(message = 'Não foi possível falar com o assistente.') {
    super(message)
    this.name = 'AgentError'
  }
}
