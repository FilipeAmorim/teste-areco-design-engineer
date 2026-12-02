import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('abre na lista de relatórios da Ana, sem relatórios de outros grupos', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Relatórios' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Carteira de Pedidos' })).toBeInTheDocument()
    // Receitas por Tipo é publicado para Financeiro/Diretoria; Ana (Comercial) não vê
    expect(screen.queryByRole('button', { name: 'Receitas por Tipo' })).not.toBeInTheDocument()
  })

  it('busca sem resultado mostra estado vazio', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Buscar por nome'), 'xyz inexistente')
    expect(screen.getByText('Nenhum relatório encontrado')).toBeInTheDocument()
  })

  it('caminho feliz no construtor: exemplo → proposta em blocos → prévia', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Novo relatório com assistente' }))
    await user.click(
      screen.getByRole('button', { name: /Pedidos em aberto por cliente com entrega este mês/ }),
    )
    expect(
      await screen.findByText(/Montei uma consulta/, {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Situação é Aberto')).toBeInTheDocument()
    expect(await screen.findByRole('table', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Pedidos em aberto por cliente/,
    )
  })

  it('salvar exige revisar baixa confiança; Desfazer remove o relatório da lista', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Novo relatório com assistente' }))
    await user.click(
      screen.getByRole('button', { name: /Pedidos em aberto por cliente com entrega este mês/ }),
    )
    await screen.findByText(/Montei uma consulta/, {}, { timeout: 3000 })
    await user.click(screen.getByRole('button', { name: 'Revisar e salvar' }))
    const dialog = screen.getByRole('dialog', { name: 'Revisar e salvar' })
    const save = within(dialog).getByRole('button', { name: 'Salvar relatório' })
    expect(save).toHaveAttribute('aria-disabled', 'true')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Revisei e aceito' }))
    await user.click(save)

    expect(await screen.findByText('Relatório salvo')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Desfazer/ }))
    await user.click(within(screen.getByRole('main')).getByRole('button', { name: 'Relatórios' }))
    expect(
      screen.queryByRole('button', { name: /Pedidos em aberto por cliente \(entrega/ }),
    ).not.toBeInTheDocument()
  })

  it('pede confirmação antes de descartar um rascunho não salvo', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Novo relatório com assistente' }))
    await user.click(screen.getByRole('button', { name: /Top 10 produtos mais vendidos/ }))
    await screen.findByText(/Montei o ranking/, {}, { timeout: 3000 })
    await user.click(screen.getAllByRole('button', { name: /Relatórios/ })[0])
    await user.click(screen.getByRole('button', { name: 'Novo relatório com assistente' }))
    expect(
      screen.getByRole('alertdialog', { name: 'Descartar o rascunho atual?' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('o nome acompanha uma proposta nova e o Desfazer restaura o nome anterior', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Novo relatório com assistente' }))
    await user.click(
      screen.getByRole('button', { name: /Pedidos em aberto por cliente com entrega este mês/ }),
    )
    await screen.findByText(/Montei uma consulta/, {}, { timeout: 3000 })
    const title = () => screen.getByRole('heading', { level: 1 })
    expect(title()).toHaveTextContent('Pedidos em aberto por cliente (entrega este mês)')

    await user.type(
      screen.getByLabelText('Descreva o relatório'),
      'vendas por vendedor com comissão{Enter}',
    )
    await screen.findByText(/Montei o total vendido por vendedor/, {}, { timeout: 3000 })
    expect(title()).toHaveTextContent('Vendas por vendedor com comissão')

    await user.click(screen.getByRole('button', { name: /Desfazer/ }))
    expect(title()).toHaveTextContent('Pedidos em aberto por cliente (entrega este mês)')
  })

  it('barra de revisão conta o progresso e leva ao ponto que precisa de atenção', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Novo relatório com assistente' }))
    await user.click(
      screen.getByRole('button', { name: /Pedidos em aberto por cliente com entrega este mês/ }),
    )
    await screen.findByText(/Montei uma consulta/, {}, { timeout: 3000 })
    const bar = screen.getByRole('progressbar', { name: 'Progresso da revisão' })
    expect(bar).toHaveAttribute('aria-valuenow', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '10')

    await user.click(screen.getByRole('button', { name: 'Aceitar "Pedidos"' }))
    expect(bar).toHaveAttribute('aria-valuenow', '1')
    // remover também conta como revisado
    await user.click(screen.getByRole('button', { name: 'Remover "Clientes"' }))
    expect(bar).toHaveAttribute('aria-valuenow', '2')

    await user.click(screen.getByRole('button', { name: '1 precisa de atenção' }))
    expect(screen.getByRole('button', { name: 'Aceitar "Soma de valor total"' })).toHaveFocus()
  })

  it('trocar para Júlia mostra todos os relatórios', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByLabelText('Persona da demonstração'))
    await user.click(screen.getByRole('option', { name: /Júlia/ }))
    const table = screen.getByRole('table')
    expect(within(table).getByRole('button', { name: 'Receitas por Tipo' })).toBeInTheDocument()
  })
})
