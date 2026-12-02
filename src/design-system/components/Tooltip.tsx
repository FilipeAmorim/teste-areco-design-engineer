import { cloneElement, useEffect, useId, useState, type ReactElement, type ReactNode } from 'react'
import { cx } from './cx'

export interface TooltipProps {
  content: ReactNode
  children: ReactElement<{ 'aria-describedby'?: string }>
  side?: 'top' | 'bottom' | 'right'
  className?: string
  /**
   * Liga o conteúdo ao gatilho via aria-describedby (padrão). Use `false` quando o tooltip só
   * repete o nome acessível do gatilho, para o leitor de tela não anunciar duas vezes.
   */
  describe?: boolean
}

/**
 * Tooltip acessível: aparece com mouse e com foco do teclado, fecha com Esc.
 * O conteúdo fica sempre no DOM (oculto visualmente quando fechado) e é ligado ao gatilho
 * por aria-describedby, para leitores de tela anunciarem a explicação.
 */
export function Tooltip({
  content,
  children,
  side = 'top',
  className,
  describe = true,
}: TooltipProps) {
  const id = useId()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!content) return <span className={cx('relative inline-flex', className)}>{children}</span>

  return (
    <span
      className={cx('relative inline-flex', className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {describe ? cloneElement(children, { 'aria-describedby': id }) : children}
      <span
        id={id}
        role="tooltip"
        aria-hidden={describe ? undefined : true}
        className={cx(
          'pointer-events-none absolute z-50 w-max max-w-64 rounded-md bg-text px-2.5 py-1.5 text-left text-xs font-normal whitespace-normal text-inverse shadow-md',
          side === 'right'
            ? 'top-1/2 left-full ml-2 -translate-y-1/2'
            : cx(
                'left-1/2 -translate-x-1/2',
                side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
              ),
          open ? 'animate-fade-in' : 'sr-only',
        )}
      >
        {content}
      </span>
    </span>
  )
}
