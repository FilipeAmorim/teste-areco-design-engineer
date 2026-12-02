import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Dialog } from './Dialog'
import { ToastProvider } from './Toast'
import { useToast } from './toast-context'

function Trigger({ onUndo }: { onUndo: () => void }) {
  const { toast } = useToast()
  return (
    <button
      type="button"
      onClick={() =>
        toast({ title: 'Relatório salvo', action: { label: 'Desfazer', onClick: onUndo } })
      }
    >
      salvar
    </button>
  )
}

describe('Toast', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('mostra Desfazer por 10 s e chama a ação ao clicar', async () => {
    const user = userEvent.setup()
    const onUndo = vi.fn()
    render(
      <ToastProvider>
        <Trigger onUndo={onUndo} />
      </ToastProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'salvar' }))
    expect(screen.getByText('Relatório salvo')).toBeInTheDocument()
    const undo = screen.getByRole('button', { name: /Desfazer \(10s\)/ })
    expect(screen.getByRole('region', { name: 'Notificações' })).toHaveAttribute(
      'aria-live',
      'polite',
    )
    await user.click(undo)
    expect(onUndo).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Relatório salvo')).not.toBeInTheDocument()
  })

  it('some sozinho depois de 10 s', () => {
    vi.useFakeTimers()
    const onUndo = vi.fn()
    render(
      <ToastProvider>
        <Trigger onUndo={onUndo} />
      </ToastProvider>,
    )
    act(() => {
      screen.getByRole('button', { name: 'salvar' }).click()
    })
    expect(screen.getByText('Relatório salvo')).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(10_500)
    })
    expect(screen.queryByText('Relatório salvo')).not.toBeInTheDocument()
    expect(onUndo).not.toHaveBeenCalled()
  })

  it('com diálogo aberto, nenhum toast cobre o rodapé; o Desfazer fica suspenso e volta', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const onUndo = vi.fn()

    function Screen() {
      const { toast } = useToast()
      const [open, setOpen] = useState(false)
      return (
        <>
          <button type="button" onClick={() => toast({ title: 'Aviso simples', tone: 'info' })}>
            info
          </button>
          <button
            type="button"
            onClick={() =>
              toast({
                title: 'Proposta substituída',
                action: { label: 'Desfazer', onClick: onUndo },
              })
            }
          >
            acao
          </button>
          <button type="button" onClick={() => setOpen(true)}>
            abrir
          </button>
          <Dialog
            open={open}
            onClose={() => setOpen(false)}
            title="Revisar e salvar"
            footer={<button type="button">Salvar relatório</button>}
          >
            conteúdo
          </Dialog>
        </>
      )
    }

    render(
      <ToastProvider>
        <Screen />
      </ToastProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'info' }))
    await user.click(screen.getByRole('button', { name: 'acao' }))
    expect(screen.getByText('Aviso simples')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'abrir' }))
    // Informativo dispensado; o de Desfazer continua no DOM, mas oculto
    expect(screen.queryByText('Aviso simples')).not.toBeInTheDocument()
    expect(screen.getByText('Proposta substituída')).not.toBeVisible()
    expect(screen.queryByRole('button', { name: /Desfazer/ })).not.toBeInTheDocument()

    // O tempo não corre enquanto suspenso: passam 30 s e o toast não expira
    act(() => {
      vi.advanceTimersByTime(30_000)
    })

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Proposta substituída')).toBeVisible()
    await user.click(screen.getByRole('button', { name: /Desfazer/ }))
    expect(onUndo).toHaveBeenCalledTimes(1)
  })
})
