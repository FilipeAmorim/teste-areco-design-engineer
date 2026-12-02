import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Tooltip } from './Tooltip'
import { computeTooltipPosition } from './tooltipPosition'

const VIEWPORT = { width: 1440, height: 900 }
const TIP = { width: 240, height: 40 }

describe('computeTooltipPosition', () => {
  it('perto do topo, abre abaixo do gatilho', () => {
    const trigger = { top: 12, left: 600, width: 120, height: 40 }
    const p = computeTooltipPosition(trigger, TIP, VIEWPORT, 'top')
    expect(p.side).toBe('bottom')
    expect(p.top).toBeGreaterThanOrEqual(trigger.top + trigger.height)
  })

  it('perto da base, abre acima mesmo pedindo embaixo', () => {
    const trigger = { top: 860, left: 600, width: 120, height: 32 }
    const p = computeTooltipPosition(trigger, TIP, VIEWPORT, 'bottom')
    expect(p.side).toBe('top')
    expect(p.top + TIP.height).toBeLessThanOrEqual(trigger.top)
  })

  it('perto da borda direita, fica inteiro dentro da janela (margem de 8 px)', () => {
    // O caso relatado: "Revisar e salvar" no canto superior direito
    const trigger = { top: 12, left: 1266, width: 158, height: 40 }
    const p = computeTooltipPosition(trigger, TIP, VIEWPORT, 'top')
    expect(p.side).toBe('bottom')
    expect(p.left).toBeGreaterThanOrEqual(8)
    expect(p.left + TIP.width).toBeLessThanOrEqual(VIEWPORT.width - 8)
    expect(p.top).toBeGreaterThanOrEqual(8)
  })

  it('perto da borda esquerda, não passa de 8 px', () => {
    const trigger = { top: 400, left: 2, width: 24, height: 24 }
    const p = computeTooltipPosition(trigger, TIP, VIEWPORT, 'top')
    expect(p.left).toBe(8)
  })

  it('side="right" sem espaço vira para a esquerda', () => {
    const trigger = { top: 400, left: 1300, width: 40, height: 40 }
    const p = computeTooltipPosition(trigger, TIP, VIEWPORT, 'right')
    expect(p.side).toBe('left')
    expect(p.left + TIP.width).toBeLessThanOrEqual(trigger.left)
  })

  it('side="right" com espaço fica à direita (menu recolhido)', () => {
    const trigger = { top: 100, left: 8, width: 48, height: 36 }
    const p = computeTooltipPosition(trigger, TIP, VIEWPORT, 'right')
    expect(p.side).toBe('right')
    expect(p.left).toBeGreaterThanOrEqual(trigger.left + trigger.width)
  })

  it('em tela estreita, tooltip largo fica dentro da janela', () => {
    const narrow = { width: 390, height: 844 }
    const trigger = { top: 60, left: 300, width: 80, height: 40 }
    const p = computeTooltipPosition(trigger, { width: 300, height: 60 }, narrow, 'top')
    expect(p.left).toBeGreaterThanOrEqual(8)
    expect(p.left + 300).toBeLessThanOrEqual(390 - 8)
  })
})

describe('Tooltip', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renderizado no body com position fixed, abaixo do gatilho perto do topo e dentro da janela', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const r =
        this.getAttribute('role') === 'tooltip'
          ? { top: 0, left: 0, width: 240, height: 40 }
          : { top: 12, left: 1266, width: 158, height: 40 }
      return {
        ...r,
        right: r.left + r.width,
        bottom: r.top + r.height,
        x: r.left,
        y: r.top,
        toJSON: () => r,
      } as DOMRect
    })

    const user = userEvent.setup()
    render(
      <div style={{ overflow: 'hidden' }}>
        <Tooltip content="Adicione ao menos um campo à proposta antes de revisar.">
          <button type="button">Revisar e salvar</button>
        </Tooltip>
      </div>,
    )
    const button = screen.getByRole('button', { name: 'Revisar e salvar' })
    const tip = screen.getByRole('tooltip', { hidden: true })
    // Ligação acessível mantida e tooltip fora do ancestral com overflow
    expect(button).toHaveAttribute('aria-describedby', tip.id)
    expect(tip.parentElement).toBe(document.body)

    await user.hover(button)
    expect(tip).toHaveClass('fixed')
    expect(tip.dataset.side).toBe('bottom')
    const top = parseFloat(tip.style.top)
    const left = parseFloat(tip.style.left)
    expect(top).toBeGreaterThanOrEqual(52)
    expect(left + 240).toBeLessThanOrEqual(1440 - 8)

    await user.keyboard('{Escape}')
    expect(tip).toHaveClass('sr-only')
  })
})
