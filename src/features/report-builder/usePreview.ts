import { useEffect, useState } from 'react'
import { DATASET } from '../../data/fixtures'
import { isDraftEmpty } from '../../domain/draft'
import { runQuery } from '../../domain/runQuery'
import type { QueryDraft, QueryResult, User } from '../../domain/types'

export type PreviewState =
  | { status: 'idle' }
  | { status: 'loading'; previous?: QueryResult }
  | { status: 'ready'; result: QueryResult }
  | { status: 'empty'; result: QueryResult }
  | { status: 'error'; message: string }

/** Latência simulada da prévia: dá tempo de ver o estado "carregando". */
const PREVIEW_DELAY_MS = 450

/**
 * Executa o rascunho sobre os dados fictícios sempre que ele muda.
 * A execução passa pela checagem de permissão da persona (defesa em profundidade).
 */
export function usePreview(draft: QueryDraft, user: User, delay = PREVIEW_DELAY_MS): PreviewState {
  const [state, setState] = useState<PreviewState>({ status: 'idle' })
  const empty = isDraftEmpty(draft)

  useEffect(() => {
    if (empty) return
    let cancelled = false
    const start = setTimeout(() => {
      if (!cancelled) {
        setState((prev) => ({
          status: 'loading',
          previous: prev.status === 'ready' || prev.status === 'empty' ? prev.result : undefined,
        }))
      }
    }, 0)
    const done = setTimeout(() => {
      if (cancelled) return
      try {
        const result = runQuery(draft, DATASET, { user })
        setState({ status: result.totalRows > 0 ? 'ready' : 'empty', result })
      } catch (error) {
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : 'Erro ao gerar a prévia.',
        })
      }
    }, delay)
    return () => {
      cancelled = true
      clearTimeout(start)
      clearTimeout(done)
    }
  }, [draft, user, delay, empty])

  return empty ? { status: 'idle' } : state
}
