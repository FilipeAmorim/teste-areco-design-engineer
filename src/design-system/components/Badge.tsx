import type { ReactNode } from 'react'
import { cx } from './cx'

export type Tone = 'neutral' | 'primary' | 'ai' | 'success' | 'warning' | 'danger' | 'locked'

export const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-surface-muted text-muted border-border',
  primary: 'bg-primary-soft text-primary border-primary-border',
  ai: 'bg-ai-soft text-ai border-ai-border',
  success: 'bg-success-soft text-success border-success-border',
  warning: 'bg-warning-soft text-warning border-warning-border',
  danger: 'bg-danger-soft text-danger border-danger-border',
  locked: 'bg-locked-soft text-locked border-locked-border',
}

export function Badge({
  tone = 'neutral',
  icon,
  children,
  className,
}: {
  tone?: Tone
  icon?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}
