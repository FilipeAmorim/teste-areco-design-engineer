import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx('rounded-lg border border-border bg-surface shadow-sm', className)}
      {...rest}
    />
  )
}

export function CardHeader({
  title,
  description,
  actions,
  icon,
  className,
  as: Heading = 'h2',
  id,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  icon?: ReactNode
  className?: string
  as?: 'h2' | 'h3'
  id?: string
}) {
  return (
    <div
      className={cx(
        'flex items-start justify-between gap-3 border-b border-border px-4 py-3',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2">
        {icon && <span className="mt-0.5 text-muted [&_svg]:size-4">{icon}</span>}
        <div className="min-w-0">
          <Heading id={id} className="text-sm font-semibold tracking-tight text-text">
            {title}
          </Heading>
          {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </div>
  )
}
