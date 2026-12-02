import { useState } from 'react'
import { allBlocks } from '../../domain/draft'
import type { Block, QueryDraft } from '../../domain/types'

export interface ReviewCounts {
  total: number
  reviewed: number
  attention: Block[]
  locked: Block[]
}

/**
 * Conta o progresso da revisão desde a última proposta nova da IA.
 * Revisado = aceito, editado ou removido. Blocos removidos são lembrados para continuarem
 * contando como revisados (senão a barra "andaria para trás" ao remover).
 */
export function useReviewCounts(draft: QueryDraft, proposalSeq: number): ReviewCounts {
  const blocks = allBlocks(draft)
  const ai = blocks.filter((b) => b.origin === 'ai' && !b.locked)
  const currentIds = new Set(ai.map((b) => b.id))

  const [known, setKnown] = useState({ seq: proposalSeq, ids: new Set<string>() })
  const missingId = ai.some((b) => !known.ids.has(b.id))
  if (known.seq !== proposalSeq) {
    setKnown({ seq: proposalSeq, ids: currentIds })
  } else if (missingId) {
    setKnown({ seq: proposalSeq, ids: new Set([...known.ids, ...currentIds]) })
  }

  const removed = [...known.ids].filter((id) => !currentIds.has(id)).length
  const reviewedPresent = ai.filter((b) => b.status !== 'pending').length
  return {
    total: ai.length + removed,
    reviewed: reviewedPresent + removed,
    attention: ai.filter((b) => b.status === 'pending' && b.confidence === 'baixa'),
    locked: blocks.filter((b) => b.locked),
  }
}
