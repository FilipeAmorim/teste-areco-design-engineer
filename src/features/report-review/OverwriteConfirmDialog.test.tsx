import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { INITIAL_REPORTS } from '../../data/fixtures'
import { OverwriteConfirmDialog } from './OverwriteConfirmDialog'

const affected = INITIAL_REPORTS.filter((r) => r.queryId === 'q-carteira').slice(1)

describe('OverwriteConfirmDialog', () => {
  it('só confirma depois de digitar o nome exato do relatório', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(
      <OverwriteConfirmDialog
        open
        reportName="Carteira de Pedidos"
        affected={affected}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    )
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    for (const r of affected) expect(screen.getByText(r.name)).toBeInTheDocument()

    const confirm = screen.getByRole('button', { name: 'Sobrescrever' })
    expect(confirm).toHaveAttribute('aria-disabled', 'true')

    const input = screen.getByLabelText(/Para confirmar, digite o nome do relatório/)
    expect(input).toHaveFocus()
    await user.type(input, 'carteira de pedidos')
    await user.click(confirm)
    expect(onConfirm).not.toHaveBeenCalled()

    await user.clear(input)
    await user.type(input, 'Carteira de Pedidos')
    expect(confirm).not.toHaveAttribute('aria-disabled')
    await user.click(confirm)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('Esc cancela', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    render(
      <OverwriteConfirmDialog
        open
        reportName="X"
        affected={affected}
        onCancel={onCancel}
        onConfirm={vi.fn()}
      />,
    )
    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalled()
  })
})
