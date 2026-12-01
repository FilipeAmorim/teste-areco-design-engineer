import { useCallback, useLayoutEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import { getUser, USERS } from '../domain/permissions'
import type { AuditEvent, AuditType } from '../domain/types'
import { auditEvent } from './audit'
import type { DataState } from './operations'
import { AppContext, appReducer, initialAppState, type AppState } from './store'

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
  // Ações chamadas mais tarde (ex.: "Desfazer" num toast) precisam do estado mais recente,
  // não do que existia quando o callback foi criado.
  const latest = useRef({ state, user })
  useLayoutEffect(() => {
    latest.current = { state, user }
  })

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
    (undoId: string) => latest.current.state.undo.some((u) => u.id === undoId),
    [],
  )

  const undo = useCallback((undoId: string) => {
    const { state: current, user: currentUser } = latest.current
    const entry = current.undo.find((u) => u.id === undoId)
    if (!entry) return false
    dispatch({
      type: 'undo',
      undoId,
      event: auditEvent(currentUser, 'desfazer', `Desfez: ${entry.label}.`),
    })
    return true
  }, [])

  const value = useMemo(
    () => ({ state, user, switchUser, log, commit, undo, canUndo }),
    [state, user, switchUser, log, commit, undo, canUndo],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
