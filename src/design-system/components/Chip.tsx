import { Lock, Pencil, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from './cx'

/**
 * Estado visual de um item editável:
 * - `ai`: sugerido pela IA e ainda não revisado (cor da IA, borda tracejada, ✨)
 * - `ai-accepted`: sugerido pela IA e aceito pela pessoa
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
  className?: string
}

const STATE_STYLES: Record<ChipState, string> = {
  ai: 'border-dashed border-ai bg-ai-soft',
  'ai-accepted': 'border-border-strong bg-surface',
  user: 'border-border-strong bg-surface',
  locked: 'border-dashed border-locked-border bg-locked-soft text-locked',
}

const STATE_ICON: Record<ChipState, { icon: ReactNode; label: string }> = {
  ai: { icon: <Sparkles className="text-ai" />, label: 'Sugerido pela IA, aguardando revisão' },
  'ai-accepted': { icon: <Sparkles className="text-muted" />, label: 'Sugerido pela IA e aceito' },
  user: { icon: <Pencil className="text-primary" />, label: 'Definido por uma pessoa' },
  locked: { icon: <Lock className="text-locked" />, label: 'Bloqueado: sem acesso' },
}

const HIGHLIGHT: Record<Exclude<ChipHighlight, null>, { ring: string; text: string }> = {
  added: { ring: 'ring-2 ring-success ring-offset-1', text: 'Novo' },
  changed: { ring: 'ring-2 ring-warning ring-offset-1', text: 'Alterado' },
  removed: { ring: 'opacity-70 line-through', text: 'Removido' },
}

export function Chip({
  state,
  label,
  detail,
  needsReview,
  highlight = null,
  actions,
  meta,
  className,
}: ChipProps) {
  const icon = STATE_ICON[state]
  return (
    <div
      className={cx(
        'group flex min-h-10 items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm text-text',
        STATE_STYLES[state],
        needsReview && state === 'ai' && 'border-warning bg-warning-soft',
        highlight && HIGHLIGHT[highlight].ring,
        className,
      )}
    >
      <span className="shrink-0 [&_svg]:size-4" title={icon.label}>
        {icon.icon}
        <span className="sr-only">{icon.label}.</span>
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cx('font-medium', state === 'locked' && 'text-locked')}>{label}</span>
          {needsReview && state === 'ai' && (
            <span className="rounded-sm bg-warning px-1.5 text-[11px] font-semibold text-inverse">
              Revisar
            </span>
          )}
          {highlight && (
            <span
              className={cx(
                'rounded-sm px-1.5 text-[11px] font-semibold',
                highlight === 'added' && 'bg-success text-inverse',
                highlight === 'changed' && 'bg-warning text-inverse',
                highlight === 'removed' && 'bg-danger text-inverse no-underline',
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
