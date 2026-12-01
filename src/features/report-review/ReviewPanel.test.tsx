import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { INITIAL_REPORTS } from '../../data/fixtures'
import { emptyDraft, fieldBlock, filterBlock, groupBlock } from '../../domain/draft'
import { getUser } from '../../domain/permissions'
import type { QueryDraft, Report, User } from '../../domain/types'
import { ReviewPanel, type ReviewPanelProps } from './ReviewPanel'

const ana = getUser('ana') as User
const carlos = getUser('carlos') as User

function aiDraft(): QueryDraft {
  const d = emptyDraft()
  d.groups.push(
    groupBlock('clientes.nome', { origin: 'ai', confidence: 'alta', reason: 'por cliente' }),
  )
  d.fields.push(
    fieldBlock('itens.valorTotal', 'sum', {
      origin: 'ai',
      confidence: 'baixa',
      reason: 'Usei o valor total dos itens.',
    }),
  )
  return d
}

const pendencies = () => within(screen.getByRole('list', { name: 'Pendências para salvar' }))

function setup(overrides: Partial<ReviewPanelProps> = {}) {
  const onConfirm = vi.fn()
  const props: ReviewPanelProps = {
    user: ana,
    draft: aiDraft(),
    name: 'Pedidos por cliente',
    description: '',
    module: 'Vendas',
    modules: ['Vendas'],
    report: null,
    affected: [],
    usedByOthers: false,
    queryOwnerId: null,
    hasChanges: true,
    onCancel: vi.fn(),
    onConfirm,
    ...overrides,
  }
  render(<ReviewPanel {...props} />)
  return { onConfirm }
}

describe('ReviewPanel', () => {
  it('bloqueia salvar enquanto houver item de baixa confiança não revisado', async () => {
    const user = userEvent.setup()
    const { onConfirm } = setup()
    const save = screen.getByRole('button', { name: 'Salvar relatório' })
    expect(save).toHaveAttribute('aria-disabled', 'true')
    expect(pendencies().getByText(/Confirme o ponto de baixa confiança/)).toBeInTheDocument()

    await user.click(save)
    expect(onConfirm).not.toHaveBeenCalled()

    await user.click(screen.getByRole('checkbox', { name: 'Revisei e aceito' }))
    expect(save).not.toHaveAttribute('aria-disabled')
    await user.click(save)
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'personal', name: 'Pedidos por cliente' }),
    )
  })

  it('bloqueia salvar com blocos bloqueados', () => {
    const d = emptyDraft()
    d.fields.push(fieldBlock('clientes.nome'))
    d.filters.push({ ...filterBlock('clientes.limiteCredito', 'gt', 50000), locked: true })
    setup({ draft: d })
    expect(screen.getByRole('button', { name: 'Salvar relatório' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(pendencies().getByText(/Remova o bloco bloqueado/)).toBeInTheDocument()
  })

  it('publicar fica desabilitado para Ana, com o motivo visível', () => {
    setup()
    const publish = screen.getByRole('radio', { name: /Publicar para grupo/ })
    expect(publish).toBeDisabled()
    expect(screen.getAllByText(/não pode publicar relatórios/).length).toBeGreaterThan(0)
  })

  it('consulta compartilhada: recomenda nova consulta e Ana não pode sobrescrever', () => {
    const report = INITIAL_REPORTS.find((r) => r.id === 'r-ana-teste') as Report
    const shared = INITIAL_REPORTS.filter((r) => r.queryId === 'q-carteira')
    setup({ report, affected: shared, usedByOthers: true, queryOwnerId: 'ana' })
    expect(screen.getByRole('radio', { name: /Salvar como nova consulta/ })).toBeChecked()
    expect(
      screen.getByRole('radio', { name: /Sobrescrever a consulta compartilhada/ }),
    ).toBeDisabled()
  })

  it('Carlos pode escolher sobrescrever, mas precisa confirmar digitando o nome', async () => {
    const user = userEvent.setup()
    const report = INITIAL_REPORTS.find((r) => r.id === 'r-carteira') as Report
    const affected = INITIAL_REPORTS.filter((r) => r.queryId === 'q-carteira' && r.id !== report.id)
    const d = emptyDraft()
    d.fields.push(fieldBlock('pedidos.numero'))
    const { onConfirm } = setup({
      user: carlos,
      draft: d,
      report,
      name: report.name,
      affected,
      usedByOthers: true,
      queryOwnerId: 'julia',
    })
    await user.click(screen.getByRole('radio', { name: /Sobrescrever a consulta compartilhada/ }))
    await user.click(screen.getByRole('button', { name: 'Salvar nova versão' }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })
})
