import { X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { cx } from './cx'
import { IconButton } from './IconButton'
import { usePresence } from './usePresence'

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** "drawer" abre como painel lateral (ex.: revisão, histórico). */
  variant?: 'modal' | 'drawer'
  /** Elemento que recebe foco ao abrir (padrão: primeiro focável). */
  initialFocus?: RefObject<HTMLElement | null>
  /** Diálogos destrutivos usam role="alertdialog". */
  role?: 'dialog' | 'alertdialog'
}

const SIZES = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' }

/** Pilha de diálogos abertos: só o do topo responde a Esc e prende o foco. */
const openStack: string[] = []

/**
 * Diálogo acessível: foco preso dentro, Esc fecha, foco volta ao elemento que abriu,
 * rolagem do fundo bloqueada.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  variant = 'modal',
  initialFocus,
  role = 'dialog',
}: DialogProps) {
  const titleId = useId()
  const descId = useId()
  const stackId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const drawer = variant === 'drawer'
  // Mantém o diálogo na tela durante a animação de saída.
  const { mounted, closing } = usePresence(open, drawer ? 200 : 150)
  const onCloseRef = useRef(onClose)
  useLayoutEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    const panel = panelRef.current
    const target = initialFocus?.current ?? panel?.querySelector<HTMLElement>(FOCUSABLE) ?? panel
    target?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    openStack.push(stackId)

    const onKeyDown = (e: KeyboardEvent) => {
      if (openStack[openStack.length - 1] !== stackId) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab' || !panel) return
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => !el.hasAttribute('aria-hidden'),
      )
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      const index = openStack.lastIndexOf(stackId)
      if (index !== -1) openStack.splice(index, 1)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus?.()
    }
  }, [open, initialFocus, stackId])

  if (!mounted) return null

  return createPortal(
    <div
      className={cx('fixed inset-0 z-40 flex', closing && 'pointer-events-none')}
      inert={closing || undefined}
    >
      <div
        className={cx(
          'absolute inset-0 bg-overlay',
          closing ? 'animate-overlay-out' : 'animate-overlay-in',
        )}
        aria-hidden
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cx(
          'relative z-10 flex max-h-full w-full flex-col bg-surface shadow-lg',
          drawer
            ? cx(
                'ml-auto h-full max-w-xl border-l border-border',
                closing ? 'animate-drawer-out' : 'animate-drawer-in',
              )
            : cx(
                'm-auto max-h-[90vh] rounded-lg border border-border',
                SIZES[size],
                'mx-4 sm:mx-auto',
                closing ? 'animate-dialog-out' : 'animate-dialog-in',
              ),
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0 border-l-2 border-primary pl-3">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight text-text">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-1 text-sm text-muted">
                {description}
              </p>
            )}
          </div>
          <IconButton label="Fechar" icon={<X />} onClick={onClose} showTooltip={false} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface-muted px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
