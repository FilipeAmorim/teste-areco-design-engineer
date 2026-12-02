import { Check, Info, KeyRound, Pencil, X } from 'lucide-react'
import {
  Button,
  Chip,
  IconButton,
  Tooltip,
  type ChipHighlight,
  type ChipState,
} from '../../design-system'
import { describeBlock } from '../../domain/draft'
import type { Block, Confidence } from '../../domain/types'

const CONFIDENCE_LABEL: Record<Confidence, string> = {
  alta: 'confiança alta',
  media: 'confiança média',
  baixa: 'confiança baixa',
}

function chipState(block: Block): ChipState {
  if (block.locked) return 'locked'
  if (block.origin === 'ai' && block.status === 'pending') return 'ai'
  if (block.origin === 'ai' && block.status === 'accepted') return 'ai-accepted'
  return 'user'
}

function detailFor(block: Block): string {
  if (block.locked) return block.lockedReason ?? 'Você não tem acesso a este campo.'
  if (block.status === 'edited') {
    return block.origin === 'ai' ? 'Sugerido pela IA · editado por você' : 'Definido por você'
  }
  if (block.origin === 'user') return 'Já salvo na consulta'
  const confidence = block.confidence ? CONFIDENCE_LABEL[block.confidence] : ''
  if (block.status === 'accepted') return `Sugerido pela IA · aceito por você`
  if (!confidence) return 'Sugerido pela IA'
  if (block.confidence === 'baixa') return `Sugerido pela IA · ${confidence}. ${block.reason ?? ''}`
  return `Sugerido pela IA · ${confidence}`
}

export interface BlockChipProps {
  block: Block
  highlight?: ChipHighlight
  disabled?: boolean
  /** Atraso da transição de aceite (aceite em lote). */
  delayMs?: number
  onAccept?: () => void
  onEdit?: () => void
  onRemove?: () => void
  onRequestAccess?: () => void
}

export function BlockChip({
  block,
  highlight,
  disabled,
  delayMs,
  onAccept,
  onEdit,
  onRemove,
  onRequestAccess,
}: BlockChipProps) {
  const label = describeBlock(block)
  const state = chipState(block)
  const removed = highlight === 'removed'

  const reason =
    block.reason && !block.locked ? (
      <Tooltip
        content={
          <span>
            <strong className="font-semibold">Por que a IA sugeriu: </strong>
            {block.reason}
            {block.confidence && ` (${CONFIDENCE_LABEL[block.confidence]})`}
          </span>
        }
      >
        <button
          type="button"
          aria-label={`Por que a IA sugeriu "${label}"?`}
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-text"
        >
          <Info aria-hidden className="size-3.5" />
        </button>
      </Tooltip>
    ) : null

  const actions = removed ? null : (
    <>
      {block.locked && onRequestAccess && (
        <Button
          size="sm"
          variant="ghost"
          icon={<KeyRound />}
          onClick={onRequestAccess}
          disabled={disabled}
        >
          Solicitar acesso
        </Button>
      )}
      {state === 'ai' && onAccept && (
        <IconButton
          size="sm"
          tone="success"
          label={`Aceitar "${label}"`}
          icon={<Check />}
          onClick={onAccept}
          disabled={disabled}
        />
      )}
      {!block.locked && block.kind !== 'source' && onEdit && (
        <IconButton
          size="sm"
          label={`Editar "${label}"`}
          icon={<Pencil />}
          onClick={onEdit}
          disabled={disabled}
        />
      )}
      {onRemove && (
        <IconButton
          size="sm"
          tone="danger"
          label={`Remover "${label}"`}
          icon={<X />}
          onClick={onRemove}
          disabled={disabled}
        />
      )}
    </>
  )

  return (
    <Chip
      state={state}
      label={label}
      detail={removed ? 'Removido no último ajuste da IA' : detailFor(block)}
      needsReview={block.confidence === 'baixa' && state === 'ai'}
      highlight={highlight}
      delayMs={delayMs}
      meta={removed ? null : reason}
      actions={actions}
    />
  )
}
