import { createContext, useContext } from 'react'

export type ToastTone = 'success' | 'info' | 'danger'

export interface ToastOptions {
  title: string
  description?: string
  tone?: ToastTone
  /** Ação de desfazer (ou outra). O toast some ao clicar. */
  action?: { label: string; onClick: () => void }
  /** Duração em ms. Padrão: 10 s com ação, 5 s sem. */
  duration?: number
}

export interface ToastContextValue {
  toast: (options: ToastOptions) => number
  dismiss: (id: number) => void
}

export const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast precisa estar dentro de <ToastProvider>')
  return ctx
}
