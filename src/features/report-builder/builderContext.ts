import { createContext, useContext } from 'react'
import type { Block, QueryDraft } from '../../domain/types'
import type { BuilderState } from '../../state/builder'

export interface BuilderApi {
  state: BuilderState
  startNew: () => void
  openReport: (reportId: string) => void
  close: () => void
  send: (prompt: string) => Promise<void>
  acceptBlock: (id: string) => void
  acceptHighConfidence: () => void
  removeBlock: (id: string) => void
  saveBlock: (block: Block, mode: 'edit' | 'add') => void
  setLimit: (limit: number | null) => void
  requestAccess: (block: Block) => void
  /** A pessoa renomeou o relatório: a IA não troca mais o nome. */
  rename: (name: string) => void
  setMeta: (meta: { description?: string; module?: string }) => void
  clearDiff: () => void
  /** Chamado após salvar/restaurar para sincronizar o construtor. */
  markSaved: (args: {
    reportId: string | null
    draft: QueryDraft
    baseDraft?: QueryDraft | null
    createdWithAi?: boolean
    name: string
    nameEditedByUser?: boolean
    description: string
    module: string
  }) => void
  failArmed: boolean
  armFailure: () => void
}

export const BuilderContext = createContext<BuilderApi | null>(null)

export function useBuilder(): BuilderApi {
  const ctx = useContext(BuilderContext)
  if (!ctx) throw new Error('useBuilder precisa estar dentro de <BuilderProvider>')
  return ctx
}
