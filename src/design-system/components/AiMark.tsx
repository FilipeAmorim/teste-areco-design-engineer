import { cx } from './cx'

/**
 * Marca da IA: um selo quadrado "IA" na cor reservada ao agente.
 * Substitui ícones genéricos de "brilho": é direto, legível e não depende de metáfora.
 * - `solid`: sugestão pendente de revisão
 * - `outline`: conteúdo da IA já aceito, ou rótulos informativos
 */
export function AiMark({
  variant = 'solid',
  className,
  label = 'Sugerido pela IA',
}: {
  variant?: 'solid' | 'outline' | 'muted'
  className?: string
  /** Nome acessível. Use `null` quando o texto ao lado já diz o mesmo. */
  label?: string | null
}) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label ?? undefined}
      aria-hidden={label ? undefined : true}
      className={cx(
        'inline-flex h-4 shrink-0 items-center rounded-sm border px-1 font-mono text-[10px] leading-none font-semibold tracking-wider',
        variant === 'solid' && 'border-ai bg-ai text-inverse',
        variant === 'outline' && 'border-ai-border bg-ai-soft text-ai',
        variant === 'muted' && 'border-border-strong bg-surface text-muted',
        className,
      )}
    >
      IA
    </span>
  )
}
