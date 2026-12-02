import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Select, type SelectOption } from './Select'

const OPTIONS: SelectOption[] = [
  { value: 'vendas', label: 'Vendas' },
  { value: 'logistica', label: 'Logística', disabled: true },
  { value: 'financeiro', label: 'Financeiro' },
  { value: 'cadastros', label: 'Cadastros' },
]

function Harness({ onChange = vi.fn() }: { onChange?: (v: string) => void }) {
  const [value, setValue] = useState('vendas')
  return (
    <>
      <label htmlFor="modulo">Módulo</label>
      <Select
        id="modulo"
        value={value}
        onChange={(v) => {
          setValue(v)
          onChange(v)
        }}
        options={OPTIONS}
      />
    </>
  )
}

describe('Select', () => {
  it('abre com clique, mostra a opção atual marcada e escolhe com clique', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const trigger = screen.getByLabelText('Módulo')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Vendas' })).toHaveAttribute('aria-selected', 'true')

    await user.click(screen.getByRole('option', { name: 'Financeiro' }))
    expect(onChange).toHaveBeenCalledWith('financeiro')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(trigger).toHaveTextContent('Financeiro')
    expect(trigger).toHaveFocus()
  })

  it('navega pelo teclado pulando opções desabilitadas', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    screen.getByLabelText('Módulo').focus()

    await user.keyboard('{ArrowDown}')
    const list = screen.getByRole('listbox')
    expect(list).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    // "Logística" está desabilitada: o ativo vai direto para "Financeiro"
    expect(list.getAttribute('aria-activedescendant')).toBe('modulo-opcao-2')
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith('financeiro')
  })

  it('Esc fecha sem alterar e devolve o foco; busca pela primeira letra', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const trigger = screen.getByLabelText('Módulo')
    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(onChange).not.toHaveBeenCalled()

    await user.click(trigger)
    await user.keyboard('c')
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith('cadastros')
  })

  it('opção desabilitada não pode ser escolhida', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await user.click(screen.getByLabelText('Módulo'))
    await user.click(screen.getByRole('option', { name: 'Logística' }))
    expect(onChange).not.toHaveBeenCalled()
  })
})
