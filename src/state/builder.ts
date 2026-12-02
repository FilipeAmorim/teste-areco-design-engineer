import type { AgentOption } from '../agent/types'
import { emptyDraft, lockForUser } from '../domain/draft'
import type { DraftDiff, QueryDraft, User } from '../domain/types'

/**
 * Estado do construtor de relatórios: conversa com o agente, rascunho em blocos,
 * destaque do último refinamento e histórico local para desfazer edições de blocos.
 */

export interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  text: string
  kind?: 'proposal' | 'question' | 'refusal' | 'not_understood' | 'error'
  options?: AgentOption[]
  /** Prompt a reenviar em "Tentar novamente". */
  retryPrompt?: string
}

export type AgentStatus = 'idle' | 'thinking' | 'error'

export interface BuilderState {
  active: boolean
  reportId: string | null
  /** Rascunho da versão carregada (para saber se houve mudança). */
  baseDraft: QueryDraft | null
  draft: QueryDraft
  name: string
  /**
   * A pessoa definiu o nome (digitou, abriu um relatório existente ou salvou).
   * Enquanto for `false`, propostas novas da IA podem sugerir outro nome.
   */
  nameEditedByUser: boolean
  description: string
  module: string
  messages: ChatMessage[]
  status: AgentStatus
  diff: DraftDiff | null
  createdWithAi: boolean
  history: QueryDraft[]
  /** Incrementa a cada proposta nova da IA (reinicia o progresso da revisão). */
  proposalSeq: number
  /** Primeira proposta da sessão: só nela a ajuda da revisão aparece expandida. */
  firstProposalSeq: number | null
}

export type BuilderAction =
  | { type: 'new' }
  | {
      type: 'open'
      reportId: string
      draft: QueryDraft
      name: string
      description: string
      module: string
      createdWithAi: boolean
    }
  | { type: 'user_message'; message: ChatMessage }
  | { type: 'agent_message'; message: ChatMessage }
  | {
      type: 'agent_proposal'
      mode: 'new' | 'refine'
      message: ChatMessage
      draft: QueryDraft
      diff: DraftDiff | null
      suggestedName: string
    }
  | {
      /** Desfaz "a nova proposta substituiu a anterior": volta rascunho e nome. */
      type: 'restore_proposal'
      draft: QueryDraft
      name: string
      nameEditedByUser: boolean
    }
  | { type: 'agent_error'; message: ChatMessage }
  | { type: 'set_draft'; draft: QueryDraft }
  | { type: 'undo_draft'; draft: QueryDraft }
  | { type: 'rename'; name: string }
  | { type: 'set_meta'; description?: string; module?: string }
  | { type: 'relock'; user: User }
  | { type: 'clear_diff' }
  | {
      type: 'saved'
      reportId: string | null
      draft: QueryDraft
      /** Padrão: o próprio rascunho salvo vira a base. */
      baseDraft?: QueryDraft | null
      createdWithAi?: boolean
      name: string
      /** Padrão: `true` (o nome foi confirmado na revisão). */
      nameEditedByUser?: boolean
      description: string
      module: string
    }
  | { type: 'close' }

export function initialBuilderState(): BuilderState {
  return {
    active: false,
    reportId: null,
    baseDraft: null,
    draft: emptyDraft(),
    name: '',
    nameEditedByUser: false,
    description: '',
    module: 'Vendas',
    messages: [],
    status: 'idle',
    diff: null,
    createdWithAi: false,
    history: [],
    proposalSeq: 0,
    firstProposalSeq: null,
  }
}

/** Mantém o que vale para a sessão inteira ao começar ou abrir outro relatório. */
function carrySession(state: BuilderState) {
  return { proposalSeq: state.proposalSeq, firstProposalSeq: state.firstProposalSeq }
}

function withHistory(
  state: BuilderState,
  draft: QueryDraft,
): Pick<BuilderState, 'draft' | 'history'> {
  return { draft, history: [...state.history.slice(-19), state.draft] }
}

export function builderReducer(state: BuilderState, action: BuilderAction): BuilderState {
  switch (action.type) {
    case 'new':
      return { ...initialBuilderState(), ...carrySession(state), active: true }
    case 'open':
      return {
        ...initialBuilderState(),
        ...carrySession(state),
        active: true,
        reportId: action.reportId,
        baseDraft: action.draft,
        draft: action.draft,
        name: action.name,
        nameEditedByUser: true,
        description: action.description,
        module: action.module,
        createdWithAi: action.createdWithAi,
      }
    case 'user_message':
      return { ...state, messages: [...state.messages, action.message], status: 'thinking' }
    case 'agent_message':
      return { ...state, messages: [...state.messages, action.message], status: 'idle' }
    case 'agent_proposal': {
      const seq = action.mode === 'new' ? state.proposalSeq + 1 : state.proposalSeq
      return {
        ...state,
        proposalSeq: seq,
        firstProposalSeq: state.firstProposalSeq ?? (action.mode === 'new' ? seq : null),
        ...withHistory(state, action.draft),
        messages: [...state.messages, action.message],
        status: 'idle',
        diff: action.diff,
        createdWithAi: true,
        // Proposta nova pode trazer nome novo, mas nunca sobrescreve um nome definido pela pessoa.
        name:
          action.mode === 'new' && !state.nameEditedByUser && action.suggestedName
            ? action.suggestedName
            : state.name,
      }
    }
    case 'restore_proposal':
      return {
        ...state,
        ...withHistory(state, action.draft),
        name: action.name,
        nameEditedByUser: action.nameEditedByUser,
        diff: null,
      }
    case 'agent_error':
      // O rascunho não é tocado: nada do que a pessoa editou se perde.
      return { ...state, messages: [...state.messages, action.message], status: 'error' }
    case 'set_draft':
      return { ...state, ...withHistory(state, action.draft) }
    case 'undo_draft':
      return { ...state, draft: action.draft, history: state.history.slice(0, -1) }
    case 'rename':
      return { ...state, name: action.name, nameEditedByUser: true }
    case 'set_meta':
      return {
        ...state,
        description: action.description ?? state.description,
        module: action.module ?? state.module,
      }
    case 'relock':
      return {
        ...state,
        draft: lockForUser(state.draft, action.user),
        baseDraft: state.baseDraft ? lockForUser(state.baseDraft, action.user) : null,
      }
    case 'clear_diff':
      return state.diff ? { ...state, diff: null } : state
    case 'saved':
      return {
        ...state,
        reportId: action.reportId,
        baseDraft:
          action.baseDraft !== undefined ? action.baseDraft : action.reportId ? action.draft : null,
        createdWithAi: action.createdWithAi ?? state.createdWithAi,
        draft: action.draft,
        name: action.name,
        nameEditedByUser: action.nameEditedByUser ?? true,
        description: action.description,
        module: action.module,
        diff: null,
        history: [],
      }
    case 'close':
      return { ...state, active: false }
  }
}
