import { useCallback, useMemo, useReducer, type ReactNode } from 'react'
import { getUser, USERS } from '../domain/permissions'
import type { AuditType } from '../domain/types'
import { auditEvent } from './audit'
import type { DataState } from './operations'
import { AppContext, appReducer, initialAppState, type AppState } from './store'
import type { AuditEvent } from '../domain/types'

let undoSeq = 0

export function AppProvider({
  children,
  initialState,
}: {
  children: ReactNode
  initialState?: AppState
}) {
  const [state, dispatch] = useReducer(appReducer, initialState ?? initialAppState())
  const user = getUser(state.userId) ?? USERS[0]

  const switchUser = useCallback(
    (userId: string) => {
      const next = getUser(userId)
      if (!next || userId === state.userId) return
      dispatch({
        type: 'switch_user',
        userId,
        event: auditEvent(
          next,
          'troca_persona',
          `Demonstração: passou a usar a persona ${next.name} (${next.title}).`,
        ),
      })
    },
    [state.userId],
  )

  const log = useCallback(
    (type: AuditType, description: string, reportId?: string) => {
      dispatch({ type: 'log', events: [auditEvent(user, type, description, { reportId })] })
    },
    [user],
  )

  const commit = useCallback((label: string, data: DataState, events: AuditEvent[]) => {
    undoSeq += 1
    const undoId = `u-${undoSeq}`
    dispatch({ type: 'commit', undoId, label, data, events })
    return undoId
  }, [])

  const canUndo = useCallback(
    (undoId: string) => state.undo.some((u) => u.id === undoId),
    [state.undo],
  )

  const undo = useCallback(
    (undoId: string) => {
      const entry = state.undo.find((u) => u.id === undoId)
      if (!entry) return false
      dispatch({
        type: 'undo',
        undoId,
        event: auditEvent(user, 'desfazer', `Desfez: ${entry.label}.`),
      })
      return true
    },
    [state.undo, user],
  )

  const value = useMemo(
    () => ({ state, user, switchUser, log, commit, undo, canUndo }),
    [state, user, switchUser, log, commit, undo, canUndo],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
