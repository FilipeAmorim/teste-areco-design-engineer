import { AlertTriangle, CheckCircle2, Info, Lock, Sparkles, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from './cx'

export type BannerTone = 'info' | 'warning' | 'danger' | 'success' | 'ai' | 'locked'

const STYLES: Record<BannerTone, { box: string; icon: ReactNode }> = {
  info: { box: 'bg-primary-soft border-primary-border', icon: <Info className="text-primary" /> },
  warning: {
    box: 'bg-warning-soft border-warning-border',
    icon: <AlertTriangle className="text-warning" />,
  },
  danger: { box: 'bg-danger-soft border-danger-border', icon: <XCircle className="text-danger" /> },
  success: {
    box: 'bg-success-soft border-success-border',
    icon: <CheckCircle2 className="text-success" />,
  },
  ai: { box: 'bg-ai-soft border-ai-border', icon: <Sparkles className="text-ai" /> },
  locked: { box: 'bg-locked-soft border-locked-border', icon: <Lock className="text-locked" /> },
}

export function Banner({
  tone = 'info',
  title,
  children,
  action,
  className,
  role,
}: {
  tone?: BannerTone
  title?: ReactNode
  children?: ReactNode
  action?: ReactNode
  className?: string
  role?: 'status' | 'alert'
}) {
  const style = STYLES[tone]
  return (
    <div
      role={role}
      className={cx(
        'flex items-start gap-3 rounded-md border px-3 py-2.5 text-sm text-text',
        style.box,
        className,
      )}
    >
      <span className="mt-0.5 shrink-0 [&_svg]:size-4" aria-hidden>
        {style.icon}
      </span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(title && 'mt-0.5', 'text-muted')}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
