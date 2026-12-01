import { useId, type ReactNode } from 'react'
import { cx } from './cx'

export interface FieldProps {
  label: string
  hint?: string
  error?: string | null
  required?: boolean
  className?: string
  hideLabel?: boolean
  children: (props: { id: string; describedBy?: string; invalid: boolean }) => ReactNode
}

/** Envolve um controle com rótulo, dica e mensagem de erro corretamente associados. */
export function Field({
  label,
  hint,
  error,
  required,
  className,
  hideLabel,
  children,
}: FieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cx('text-sm font-medium text-text', hideLabel && 'sr-only')}>
        {label}
        {required && (
          <span className="text-danger" aria-hidden>
            {' '}
            *
          </span>
        )}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
