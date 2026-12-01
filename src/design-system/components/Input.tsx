import type { InputHTMLAttributes, Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { cx } from './cx'

const CONTROL =
  'w-full rounded-md border border-border-strong bg-surface px-3 text-sm text-text placeholder:text-muted ' +
  'focus-visible:border-primary aria-invalid:border-danger disabled:cursor-not-allowed disabled:bg-surface-muted'

export function Input({
  className,
  ref,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input ref={ref} className={cx(CONTROL, 'h-10', className)} {...rest} />
}

export function Textarea({
  className,
  ref,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  return (
    <textarea ref={ref} className={cx(CONTROL, 'min-h-20 resize-y py-2', className)} {...rest} />
  )
}

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export function Select({
  className,
  options,
  placeholder,
  ref,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  options: SelectOption[]
  placeholder?: string
  ref?: Ref<HTMLSelectElement>
}) {
  return (
    <select ref={ref} className={cx(CONTROL, 'h-10 pr-8', className)} {...rest}>
      {placeholder && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function Checkbox({
  label,
  className,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: string }) {
  return (
    <label
      className={cx('inline-flex cursor-pointer items-start gap-2 text-sm text-text', className)}
    >
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" {...rest} />
      <span>{label}</span>
    </label>
  )
}
