import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EditableTitle } from './EditableTitle'

describe('EditableTitle', () => {
  it('clique edita, Enter salva', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<EditableTitle value="Carteira" onSave={onSave} />)
    await user.click(screen.getByRole('button', { name: /Nome do relatório: Carteira/ }))
    const input = screen.getByLabelText('Nome do relatório')
    await user.clear(input)
    await user.type(input, 'Carteira do mês{Enter}')
    expect(onSave).toHaveBeenCalledWith('Carteira do mês')
    expect(screen.queryByLabelText('Nome do relatório')).not.toBeInTheDocument()
  })

  it('Esc cancela sem salvar; Enter no título abre a edição', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<EditableTitle value="Carteira" onSave={onSave} />)
    screen.getByRole('button', { name: /Nome do relatório/ }).focus()
    await user.keyboard('{Enter}')
    const input = screen.getByLabelText('Nome do relatório')
    await user.type(input, ' alterado{Escape}')
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Carteira')
  })
})
