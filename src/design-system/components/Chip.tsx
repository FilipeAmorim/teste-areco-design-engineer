import { Lock, PenLine } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { AiMark } from './AiMark'
import { cx } from './cx'

/**
 * Estado visual de um item editável:
 * - `ai`: sugerido pela IA e ainda não revisado (faixa lateral e selo "IA" na cor da IA)
 * - `ai-accepted`: sugerido pela IA e aceito pela pessoa (selo "IA" discreto)
 * - `user`: definido por uma pessoa (nesta sessão ou em versões salvas)
 * - `locked`: referência a algo que a pessoa não pode acessar
 */
export type ChipState = 'ai' | 'ai-accepted' | 'user' | 'locked'
export type ChipHighlight = 'added' | 'changed' | 'removed' | null

export interface ChipProps {
  state: ChipState
  label: ReactNode
  /** Linha secundária (ex.: motivo do bloqueio). */
  detail?: ReactNode
  /** Destaque de baixa confiança: precisa de revisão. */
  needsReview?: boolean
  highlight?: ChipHighlight
  /** Ações à direita (aceitar, editar, remover...). */
  actions?: ReactNode
  /** Elementos auxiliares à esquerda das ações (ex.: botão de motivo). */
  meta?: ReactNode
  /** Atraso da transição/confirmação, para aceitar vários blocos em sequência rápida. */
  delayMs?: number
  className?: string
}

/** Faixa à esquerda: a forma mais rápida de varrer a lista e ver o que veio de onde. */
const STRIPE: Record<ChipState, string> = {
  ai: 'before:bg-ai',
  'ai-accepted': 'before:bg-ai-border',
  user: 'before:bg-primary',
  locked: 'before:bg-locked-border',
}

const SURFACE: Record<ChipState, string> = {
  ai: 'border-dashed border-ai bg-ai-soft',
  'ai-accepted': 'border-border bg-surface',
  user: 'border-border bg-surface',
  locked: 'border-locked-border bg-locked-soft text-locked',
}

const STATE_LABEL: Record<ChipState, string> = {
  ai: 'Sugerido pela IA, aguardando revisão',
  'ai-accepted': 'Sugerido pela IA e aceito',
  user: 'Definido por uma pessoa',
  locked: 'Bloqueado: sem acesso',
}

const HIGHLIGHT: Record<
  Exclude<ChipHighlight, null>,
  { ring: string; text: string; tag: string }
> = {
  added: {
    ring: 'outline-1 outline-success animate-glow-added',
    text: 'Novo',
    tag: 'bg-success text-inverse',
  },
  changed: {
    ring: 'outline-1 outline-warning-border animate-glow-changed',
    text: 'Alterado',
    tag: 'bg-warning text-inverse',
  },
  removed: { ring: 'opacity-70', text: 'Removido', tag: 'bg-danger text-inverse' },
}

function StateMark({ state }: { state: ChipState }) {
  if (state === 'ai') return <AiMark label={null} />
  if (state === 'ai-accepted') return <AiMark variant="muted" label={null} />
  if (state === 'locked') return <Lock aria-hidden className="size-3.5 text-locked" />
  return <PenLine aria-hidden className="size-3.5 text-primary" />
}

export function Chip({
  state,
  label,
  detail,
  needsReview,
  highlight = null,
  actions,
  meta,
  delayMs = 0,
  className,
}: ChipProps) {
  const review = needsReview && state === 'ai'
  // Ao passar de "sugestão" para "aceito", o selo faz uma confirmação breve (uma vez).
  const [lastState, setLastState] = useState(state)
  const [popKey, setPopKey] = useState(0)
  if (state !== lastState) {
    setLastState(state)
    if (lastState === 'ai' && state === 'ai-accepted') setPopKey((k) => k + 1)
  }
  return (
    <div
      className={cx(
        'group relative flex min-h-10 items-center gap-2.5 overflow-hidden rounded-md border py-1.5 pr-1.5 pl-3.5 text-sm text-text',
        'transition-[background-color,border-color,opacity] duration-(--duration-base) ease-standard',
        "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:transition-colors before:duration-(--duration-base) before:content-['']",
        STRIPE[state],
        SURFACE[state],
        review && 'border-warning-border bg-warning-soft before:bg-warning',
        highlight && HIGHLIGHT[highlight].ring,
        className,
      )}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      <span
        key={popKey}
        className={cx('flex w-6 shrink-0 justify-center', popKey > 0 && 'animate-pop')}
        style={popKey > 0 && delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
      >
        <StateMark state={state} />
        <span className="sr-only">{STATE_LABEL[state]}.</span>
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cx(
              'font-medium',
              state === 'locked' && 'text-locked',
              highlight === 'removed' && 'line-through',
            )}
          >
            {label}
          </span>
          {review && (
            <span className="rounded-sm bg-warning px-1.5 text-2xs font-semibold tracking-wide text-inverse uppercase">
              Revisar
            </span>
          )}
          {highlight && (
            <span
              className={cx(
                'rounded-sm px-1.5 text-2xs font-semibold tracking-wide uppercase',
                HIGHLIGHT[highlight].tag,
              )}
            >
              {HIGHLIGHT[highlight].text}
            </span>
          )}
        </div>
        {detail && <div className="mt-0.5 text-xs text-muted">{detail}</div>}
      </div>
      {meta}
      {actions && <div className="flex shrink-0 items-center gap-0.5">{actions}</div>}
    </div>
  )
}
