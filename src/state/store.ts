import { createContext, useContext } from 'react'
import { INITIAL_AUDIT, INITIAL_QUERIES, INITIAL_REPORTS } from '../data/fixtures'
import type { AuditEvent, AuditType, User } from '../domain/types'
import type { DataState } from './operations'

/**
 * Estado global: persona atual, dados (consultas e relatórios), auditoria e pilha de desfazer.
 * useReducer + Context, sem bibliotecas.
 */

export interface UndoEntry {
  id: string
  label: string
  snapshot: DataState
}

export interface AppState {
  userId: string
  data: DataState
  audit: AuditEvent[]
  undo: UndoEntry[]
}

export type AppAction =
  | { type: 'switch_user'; userId: string; event: AuditEvent }
  | { type: 'log'; events: AuditEvent[] }
  | { type: 'commit'; undoId: string; label: string; data: DataState; events: AuditEvent[] }
  | { type: 'undo'; undoId: string; event: AuditEvent }

export function initialAppState(): AppState {
  return {
    userId: 'ana',
    data: { queries: INITIAL_QUERIES, reports: INITIAL_REPORTS },
    audit: INITIAL_AUDIT,
    undo: [],
  }
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'switch_user':
      return { ...state, userId: action.userId, audit: [...state.audit, action.event] }
    case 'log':
      return { ...state, audit: [...state.audit, ...action.events] }
    case 'commit':
      return {
        ...state,
        data: action.data,
        audit: [...state.audit, ...action.events],
        undo: [
          ...state.undo.slice(-19),
          { id: action.undoId, label: action.label, snapshot: state.data },
        ],
      }
    case 'undo': {
      const index = state.undo.findIndex((u) => u.id === action.undoId)
      if (index === -1) return state
      // Desfazer uma ação também desfaz as que vieram depois dela (ordem cronológica).
      return {
        ...state,
        data: state.undo[index].snapshot,
        undo: state.undo.slice(0, index),
        audit: [...state.audit, action.event],
      }
    }
  }
}

export interface AppContextValue {
  state: AppState
  user: User
  switchUser: (userId: string) => void
  log: (type: AuditType, description: string, reportId?: string) => void
  /** Aplica uma mudança de dados com possibilidade de desfazer. Retorna o id para desfazer. */
  commit: (label: string, data: DataState, events: AuditEvent[]) => string
  undo: (undoId: string) => boolean
  canUndo: (undoId: string) => boolean
}

export const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp precisa estar dentro de <AppProvider>')
  return ctx
}
