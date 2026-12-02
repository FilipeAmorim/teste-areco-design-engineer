import {
  cloneElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { cx } from './cx'
import { computeTooltipPosition, VIEWPORT_MARGIN, type TooltipSide } from './tooltipPosition'

export interface TooltipProps {
  content: ReactNode
  children: ReactElement<{ 'aria-describedby'?: string }>
  /** Lado preferido. Se não couber na janela, o tooltip vira para o lado oposto. */
  side?: TooltipSide
  className?: string
  /**
   * Liga o conteúdo ao gatilho via aria-describedby (padrão). Use `false` quando o tooltip só
   * repete o nome acessível do gatilho, para o leitor de tela não anunciar duas vezes.
   */
  describe?: boolean
}

/**
 * Tooltip acessível: aparece com mouse e com foco do teclado, fecha com Esc.
 * - Renderizado em portal no `body` com `position: fixed`: nenhum ancestral com overflow corta.
 * - Ao abrir, mede gatilho e tooltip e escolhe o lado que cabe, sempre a 8 px das bordas.
 * - O conteúdo fica sempre no DOM (oculto visualmente quando fechado) e é ligado ao gatilho
 *   por aria-describedby, para leitores de tela anunciarem a explicação.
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
  const triggerRef = useRef<HTMLSpanElement>(null)
  const tipRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Posiciona antes da pintura (sem piscar) e acompanha rolagem e redimensionamento.
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const trigger = triggerRef.current
      const tip = tipRef.current
      if (!trigger || !tip) return
      const t = trigger.getBoundingClientRect()
      const r = tip.getBoundingClientRect()
      const placement = computeTooltipPosition(
        { top: t.top, left: t.left, width: t.width, height: t.height },
        { width: r.width, height: r.height },
        { width: window.innerWidth, height: window.innerHeight },
        side,
      )
      tip.style.top = `${placement.top}px`
      tip.style.left = `${placement.left}px`
      tip.dataset.side = placement.side
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open, side, content])

  if (!content) return <span className={cx('relative inline-flex', className)}>{children}</span>

  return (
    <span
      ref={triggerRef}
      className={cx('relative inline-flex', className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {describe ? cloneElement(children, { 'aria-describedby': id }) : children}
      {createPortal(
        <span
          ref={tipRef}
          id={id}
          role="tooltip"
          aria-hidden={describe ? undefined : true}
          style={
            open ? { maxWidth: `min(16rem, calc(100vw - ${VIEWPORT_MARGIN * 2}px))` } : undefined
          }
          className={cx(
            'pointer-events-none rounded-md bg-text px-2.5 py-1.5 text-left text-xs font-normal whitespace-normal text-inverse shadow-md',
            open ? 'fixed top-0 left-0 z-[70] w-max animate-fade-only' : 'sr-only',
          )}
        >
          {content}
        </span>,
        document.body,
      )}
    </span>
  )
}
