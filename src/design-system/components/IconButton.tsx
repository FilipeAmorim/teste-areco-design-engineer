import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { cx } from './cx'
import { Tooltip } from './Tooltip'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Nome acessível obrigatório: o botão só tem ícone. */
  label: string
  icon: ReactNode
  tone?: 'neutral' | 'ai' | 'danger' | 'success'
  size?: 'sm' | 'md'
  showTooltip?: boolean
  ref?: Ref<HTMLButtonElement>
}

const TONES = {
  neutral: 'text-muted hover:bg-surface-muted hover:text-text',
  ai: 'text-ai hover:bg-ai-soft',
  danger: 'text-danger hover:bg-danger-soft',
  success: 'text-success hover:bg-success-soft',
}

export function IconButton({
  label,
  icon,
  tone = 'neutral',
  size = 'md',
  showTooltip = true,
  className,
  type = 'button',
  ref,
  ...rest
}: IconButtonProps) {
  const button = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        size === 'sm' ? 'size-7 [&_svg]:size-3.5' : 'size-9 [&_svg]:size-4',
        TONES[tone],
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  )
  return showTooltip ? (
    <Tooltip content={label} describe={false}>
      {button}
    </Tooltip>
  ) : (
    button
  )
}
