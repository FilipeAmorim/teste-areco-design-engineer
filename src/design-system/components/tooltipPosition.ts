export type TooltipSide = 'top' | 'bottom' | 'right' | 'left'

export interface Rect {
  top: number
  left: number
  width: number
  height: number
}

export interface Size {
  width: number
  height: number
}

export interface TooltipPlacement {
  top: number
  left: number
  side: TooltipSide
}

/** Distância mínima das bordas da janela. */
export const VIEWPORT_MARGIN = 8
/** Espaço entre o gatilho e o tooltip. */
export const TOOLTIP_GAP = 6

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

/**
 * Posição do tooltip (coordenadas de `position: fixed`) que nunca sai da janela.
 * - Usa o lado pedido se couber; senão, o oposto; se nenhum couber, o que tiver mais espaço.
 * - Depois ajusta o outro eixo para manter 8 px de margem das bordas.
 */
export function computeTooltipPosition(
  trigger: Rect,
  tip: Size,
  viewport: Size,
  preferred: TooltipSide,
  margin = VIEWPORT_MARGIN,
  gap = TOOLTIP_GAP,
): TooltipPlacement {
  const bottomEdge = trigger.top + trigger.height
  const rightEdge = trigger.left + trigger.width
  const space: Record<TooltipSide, number> = {
    top: trigger.top - gap - margin,
    bottom: viewport.height - bottomEdge - gap - margin,
    left: trigger.left - gap - margin,
    right: viewport.width - rightEdge - gap - margin,
  }
  const needed = (s: TooltipSide) => (s === 'top' || s === 'bottom' ? tip.height : tip.width)
  const opposite: Record<TooltipSide, TooltipSide> = {
    top: 'bottom',
    bottom: 'top',
    left: 'right',
    right: 'left',
  }

  let side = preferred
  if (space[side] < needed(side)) {
    const flipped = opposite[side]
    if (space[flipped] >= needed(flipped)) side = flipped
    else if (side === 'left' || side === 'right') {
      // Lateral não cabe de nenhum lado: tenta em cima ou embaixo.
      side = space.top >= tip.height || space.top >= space.bottom ? 'top' : 'bottom'
    } else if (space[flipped] > space[side]) side = flipped
  }

  const maxLeft = viewport.width - tip.width - margin
  const maxTop = viewport.height - tip.height - margin
  if (side === 'top' || side === 'bottom') {
    const top = side === 'top' ? trigger.top - gap - tip.height : bottomEdge + gap
    const left = trigger.left + trigger.width / 2 - tip.width / 2
    return { side, top: clamp(top, margin, maxTop), left: clamp(left, margin, maxLeft) }
  }
  const left = side === 'right' ? rightEdge + gap : trigger.left - gap - tip.width
  const top = trigger.top + trigger.height / 2 - tip.height / 2
  return { side, top: clamp(top, margin, maxTop), left: clamp(left, margin, maxLeft) }
}
