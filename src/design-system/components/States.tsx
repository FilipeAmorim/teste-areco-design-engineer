import { AlertTriangle, Inbox, RotateCcw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './Button'
import { cx } from './cx'

export function EmptyState({
  icon = <Inbox />,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cx(
        'flex flex-col items-center justify-center gap-2 px-6 py-10 text-center',
        className,
      )}
    >
      <span className="mb-1 flex size-10 items-center justify-center rounded-md border border-dashed border-border-strong text-muted [&_svg]:size-5">
        {icon}
      </span>
      <p className="text-sm font-semibold text-text">{title}</p>
      {description && <div className="max-w-sm text-sm text-muted">{description}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function ErrorState({
  title = 'Algo deu errado',
  description,
  onRetry,
  retryLabel = 'Tentar novamente',
  className,
}: {
  title?: string
  description?: ReactNode
  onRetry?: () => void
  retryLabel?: string
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cx(
        'flex flex-col items-center justify-center gap-2 px-6 py-10 text-center',
        className,
      )}
    >
      <span className="mb-1 flex size-10 items-center justify-center rounded-md border border-danger-border bg-danger-soft text-danger [&_svg]:size-5">
        <AlertTriangle />
      </span>
      <p className="text-sm font-semibold text-text">{title}</p>
      {description && <div className="max-w-sm text-sm text-muted">{description}</div>}
      {onRetry && (
        <Button className="mt-2" size="sm" icon={<RotateCcw />} onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  )
}
