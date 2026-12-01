import { allBlocks, blockFieldId, diffDrafts, lockForUser } from '../domain/draft'
import { visibleSchema } from '../domain/permissions'
import type { QueryDraft, User, VisibleSchema } from '../domain/types'
import { interpret } from './scenarios'
import { AgentError, type AgentProvider, type AgentRequest, type AgentResponse } from './types'

/**
 * Agente simulado, determinístico, sem LLM. Implementa a mesma interface (`AgentProvider`)
 * que um agente real implementaria — trocar por uma API é trocar o provedor.
 */

export interface MockAgentOptions {
  /** Latência simulada em ms [mín, máx]. Use [0, 0] em testes. */
  latencyMs?: [number, number]
}

export interface MockAgent extends AgentProvider {
  /** Faz a próxima chamada falhar como erro de rede (botão do modo demonstração). */
  failNext(): void
}

/**
 * Última barreira: qualquer bloco que referencie um campo fora do esquema visível vira
 * bloqueado, mesmo que o roteiro (ou um LLM real) tenha errado.
 */
export function enforceVisibleSchema(draft: QueryDraft, schema: VisibleSchema): QueryDraft {
  const visibleFields = new Set(schema.sources.flatMap((s) => s.fields.map((f) => f.id)))
  const visibleSources = new Set(schema.sources.map((s) => s.id))
  const restricted = new Map(schema.restricted.map((r) => [r.id, r]))
  const guard = <T extends QueryDraft[keyof Omit<QueryDraft, 'limit'>][number]>(b: T): T => {
    const fieldId = blockFieldId(b)
    const ok =
      fieldId === null
        ? b.kind === 'source' && visibleSources.has(b.sourceId)
        : visibleFields.has(fieldId)
    if (ok || b.locked) return b
    const label = fieldId ? (restricted.get(fieldId)?.label ?? 'este campo') : 'esta fonte'
    return {
      ...b,
      locked: true,
      lockedReason: `Você não tem acesso a ${label}. Peça ao seu gestor.`,
    }
  }
  return {
    ...draft,
    sources: draft.sources.map(guard).filter((s) => !s.locked),
    fields: draft.fields.map(guard),
    filters: draft.filters.map(guard),
    groups: draft.groups.map(guard),
    sorts: draft.sorts.map(guard),
  }
}

function postProcess(request: AgentRequest, response: AgentResponse): AgentResponse {
  if (response.kind !== 'proposal') return response
  const draft = enforceVisibleSchema(response.draft, request.schema)
  const diff =
    request.currentDraft && response.mode === 'refine'
      ? diffDrafts(request.currentDraft, draft)
      : undefined
  return { ...response, draft, diff }
}

function wait(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve()
}

export function createMockAgent(options: MockAgentOptions = {}): MockAgent {
  const [min, max] = options.latencyMs ?? [600, 1400]
  let failNext = false
  return {
    name: 'Assistente simulado (sem IA real)',
    failNext() {
      failNext = true
    },
    async propose(request) {
      await wait(min + Math.random() * (max - min))
      if (failNext) {
        failNext = false
        throw new AgentError('O assistente não respondeu (falha de rede simulada).')
      }
      return postProcess(request, interpret(request))
    },
  }
}

/** Monta a requisição a partir da pessoa: o agente recebe só o esquema visível, nunca dados. */
export function buildRequest(
  prompt: string,
  user: User,
  currentDraft?: QueryDraft | null,
): AgentRequest {
  return {
    prompt,
    schema: visibleSchema(user),
    currentDraft: currentDraft ? lockForUser(currentDraft, user) : null,
  }
}

const defaultAgent = createMockAgent()

/** Atalho: `mockAgent.propose(prompt, user, currentDraft?)`. */
export const mockAgent = {
  agent: defaultAgent,
  propose(
    prompt: string,
    user: User,
    currentDraft?: QueryDraft | null,
    provider: AgentProvider = defaultAgent,
  ) {
    return provider.propose(buildRequest(prompt, user, currentDraft))
  },
}

/** Lista de campos usados (não bloqueados) — útil para auditoria e testes. */
export function usedFieldIds(draft: QueryDraft): string[] {
  return allBlocks(draft)
    .filter((b) => !b.locked)
    .map(blockFieldId)
    .filter((id): id is NonNullable<typeof id> => id !== null)
}
