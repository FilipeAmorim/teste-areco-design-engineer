import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
})
