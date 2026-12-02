import { Check, ChevronDown } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { cx } from './cx'
import { usePresence } from './usePresence'

export interface SelectOption {
  value: string
  label: string
  /** Texto auxiliar, à direita da opção. */
  hint?: string
  disabled?: boolean
}

export interface SelectProps {
  id?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  size?: 'sm' | 'md'
  /** `sidebar` para uso sobre a barra lateral escura. */
  tone?: 'default' | 'sidebar'
  className?: string
  'aria-label'?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}

const LIST_MAX_HEIGHT = 288
const EXIT_MS = 120

interface Position {
  top: number
  left: number
  width: number
  upward: boolean
}

/**
 * Lista suspensa própria (padrão ARIA "listbox"): estilizada, com animação de abrir e recolher,
 * navegação por teclado (setas, Home, End, Enter, Esc, Tab e busca pela primeira letra).
 * A lista é renderizada num portal para não ser cortada por painéis com rolagem.
 */
export function Select({
  id: idProp,
  value,
  onChange,
  options,
  placeholder = 'Selecione',
  disabled,
  size = 'md',
  tone = 'default',
  className,
  ...aria
}: SelectProps) {
  const autoId = useId()
  const id = idProp ?? autoId
  const listId = `${id}-lista`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [position, setPosition] = useState<Position | null>(null)
  const typeahead = useRef({ text: '', at: 0 })
  const { mounted, closing } = usePresence(open, EXIT_MS)

  const selectedIndex = options.findIndex((o) => o.value === value)
  const selected = options[selectedIndex]

  const measure = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const below = window.innerHeight - rect.bottom
    const wanted = Math.min(LIST_MAX_HEIGHT, options.length * 36 + 8)
    const upward = below < wanted + 8 && rect.top > below
    setPosition({
      top: upward ? rect.top - 4 : rect.bottom + 4,
      left: rect.left,
      width: rect.width,
      upward,
    })
  }, [options.length])

  const openList = (index = selectedIndex) => {
    if (disabled) return
    measure()
    setActive(index >= 0 ? index : firstEnabled(options, 0, 1))
    setOpen(true)
  }

  const close = (returnFocus = true) => {
    setOpen(false)
    if (returnFocus) triggerRef.current?.focus()
  }

  const choose = (index: number) => {
    const option = options[index]
    if (!option || option.disabled) return
    onChange(option.value)
    close()
  }

  // Ao abrir: foco na lista e opção ativa visível.
  useLayoutEffect(() => {
    if (!open) return
    listRef.current?.focus({ preventScroll: true })
  }, [open])

  useEffect(() => {
    if (!open || active < 0) return
    const el = document.getElementById(`${id}-opcao-${active}`)
    el?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active, id])

  // Fecha ao clicar fora; reposiciona ao rolar ou redimensionar.
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target) || listRef.current?.contains(target)) return
      setOpen(false)
    }
    const onMove = () => measure()
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [open, measure])

  const move = (from: number, step: 1 | -1) => {
    const next = firstEnabled(options, from + step, step)
    if (next !== -1) setActive(next)
  }

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      openList(e.key === 'ArrowUp' && selectedIndex < 0 ? options.length - 1 : selectedIndex)
    }
  }

  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    // Não deixa Esc/Tab chegarem ao diálogo que contém o campo.
    e.stopPropagation()
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        move(active, 1)
        return
      case 'ArrowUp':
        e.preventDefault()
        move(active, -1)
        return
      case 'Home':
        e.preventDefault()
        setActive(firstEnabled(options, 0, 1))
        return
      case 'End':
        e.preventDefault()
        setActive(firstEnabled(options, options.length - 1, -1))
        return
      case 'Enter':
      case ' ':
        e.preventDefault()
        choose(active)
        return
      case 'Escape':
        e.preventDefault()
        close()
        return
      case 'Tab':
        close(false)
        return
    }
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const now = Date.now()
      const t = typeahead.current
      t.text = now - t.at < 600 ? t.text + e.key.toLowerCase() : e.key.toLowerCase()
      t.at = now
      const match = options.findIndex(
        (o) => !o.disabled && o.label.toLowerCase().startsWith(t.text),
      )
      if (match !== -1) setActive(match)
    }
  }

  const sidebar = tone === 'sidebar'

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-invalid={aria['aria-invalid'] || undefined}
        aria-describedby={aria['aria-describedby']}
        aria-label={aria['aria-label']}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onTriggerKey}
        className={cx(
          'group inline-flex w-full items-center justify-between gap-2 rounded-md border text-left transition-colors',
          size === 'sm' ? 'h-8 px-2.5 text-sm' : 'h-10 px-3 text-sm',
          sidebar
            ? 'border-sidebar-border bg-sidebar-raised text-sidebar-text hover:border-sidebar-muted'
            : 'border-border-strong bg-surface text-text hover:border-muted aria-invalid:border-danger',
          open && !sidebar && 'border-primary',
          'disabled:cursor-not-allowed disabled:opacity-60',
          className,
        )}
      >
        <span
          className={cx('truncate', !selected && (sidebar ? 'text-sidebar-muted' : 'text-muted'))}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          aria-hidden
          className={cx(
            'size-4 shrink-0 transition-transform duration-(--duration-base) ease-standard',
            sidebar ? 'text-sidebar-muted' : 'text-muted',
            open && 'rotate-180',
          )}
        />
      </button>
      {mounted &&
        position &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={id}
            aria-activedescendant={active >= 0 ? `${id}-opcao-${active}` : undefined}
            onKeyDown={onListKey}
            style={{
              position: 'fixed',
              left: position.left,
              minWidth: position.width,
              maxWidth: Math.max(position.width, 360),
              maxHeight: LIST_MAX_HEIGHT,
              ...(position.upward
                ? { bottom: window.innerHeight - position.top }
                : { top: position.top }),
            }}
            className={cx(
              'z-[60] overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-popover outline-none',
              position.upward ? 'origin-bottom' : 'origin-top',
              closing
                ? cx(
                    'pointer-events-none',
                    position.upward ? 'animate-popover-out-up' : 'animate-popover-out',
                  )
                : position.upward
                  ? 'animate-popover-in-up'
                  : 'animate-popover-in',
            )}
          >
            {options.map((o, i) => {
              const isSelected = o.value === value
              return (
                <li
                  key={o.value}
                  id={`${id}-opcao-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={o.disabled || undefined}
                  onPointerMove={() => !o.disabled && setActive(i)}
                  onClick={() => choose(i)}
                  className={cx(
                    'flex min-h-8 cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-text select-none',
                    i === active && 'bg-surface-muted',
                    isSelected && 'font-medium text-primary',
                    o.disabled && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <Check
                    aria-hidden
                    className={cx('size-3.5 shrink-0', isSelected ? 'opacity-100' : 'opacity-0')}
                  />
                  <span className="flex-1">{o.label}</span>
                  {o.hint && <span className="text-xs text-muted">{o.hint}</span>}
                </li>
              )
            })}
          </ul>,
          document.body,
        )}
    </>
  )
}

function firstEnabled(options: SelectOption[], from: number, step: 1 | -1): number {
  for (let i = from; i >= 0 && i < options.length; i += step) {
    if (!options[i].disabled) return i
  }
  return -1
}
