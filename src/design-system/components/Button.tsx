import { Loader2 } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { cx } from './cx'
import { Tooltip } from './Tooltip'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'ai'
export type ButtonSize = 'sm' | 'md'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: ReactNode
  loading?: boolean
  /**
   * Motivo de o botão estar desabilitado. Quando informado, o botão continua focável
   * (aria-disabled) e mostra o motivo em um tooltip. É melhor que um botão "mudo".
   */
  disabledReason?: string | null
  /**
   * Permite quebrar o texto em várias linhas e limita o botão à largura do contêiner.
   * Use para rótulos longos e variáveis (ex.: opções sugeridas no chat).
   */
  wrap?: boolean
  ref?: Ref<HTMLButtonElement>
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-inverse hover:bg-primary-hover border border-primary',
  secondary: 'bg-surface text-text border border-border-strong hover:bg-surface-muted',
  ghost: 'bg-transparent text-text border border-transparent hover:bg-surface-muted',
  danger: 'bg-danger text-inverse border border-danger hover:bg-danger-hover',
  ai: 'bg-ai text-inverse border border-ai hover:bg-ai-hover',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'px-3 text-sm gap-1.5',
  md: 'px-4 text-sm gap-2',
}

/** Altura fixa no modo normal; altura mínima (cresce com o texto) no modo `wrap`. */
const HEIGHTS: Record<ButtonSize, { fixed: string; min: string }> = {
  sm: { fixed: 'h-8', min: 'min-h-8' },
  md: { fixed: 'h-10', min: 'min-h-10' },
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  loading = false,
  disabled,
  disabledReason,
  className,
  children,
  onClick,
  type = 'button',
  wrap = false,
  ref,
  ...rest
}: ButtonProps) {
  const softDisabled = Boolean(disabled && disabledReason)
  const button = (
    <button
      ref={ref}
      type={type}
      disabled={disabled && !softDisabled}
      aria-disabled={softDisabled || undefined}
      aria-busy={loading || undefined}
      onClick={softDisabled || loading ? (e) => e.preventDefault() : onClick}
      className={cx(
        'inline-flex items-center rounded-md font-medium transition-colors',
        wrap
          ? cx(
              HEIGHTS[size].min,
              'max-w-full min-w-0 justify-start py-1.5 text-left whitespace-normal',
            )
          : cx(HEIGHTS[size].fixed, 'shrink-0 justify-center whitespace-nowrap'),
        'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
        '[&_svg]:size-4',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 aria-hidden className="animate-spin" /> : icon}
      {children}
    </button>
  )
  // Sempre envolve no Tooltip para a estrutura do DOM não mudar quando o botão habilita.
  return (
    <Tooltip
      content={softDisabled ? disabledReason : null}
      className={wrap ? 'max-w-full' : undefined}
    >
      {button}
    </Tooltip>
  )
}
