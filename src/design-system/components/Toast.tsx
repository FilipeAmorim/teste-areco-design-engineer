import { CheckCircle2, Info, Undo2, X, XCircle } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { cx } from './cx'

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

interface ToastItem extends Required<Pick<ToastOptions, 'title' | 'tone' | 'duration'>> {
  id: number
  description?: string
  action?: ToastOptions['action']
}

interface ToastContextValue {
  toast: (options: ToastOptions) => number
  dismiss: (id: number) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast precisa estar dentro de <ToastProvider>')
  return ctx
}

const ICONS: Record<ToastTone, ReactNode> = {
  success: <CheckCircle2 className="text-success" />,
  info: <Info className="text-primary" />,
  danger: <XCircle className="text-danger" />,
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback((options: ToastOptions) => {
    const id = nextId.current++
    const item: ToastItem = {
      id,
      title: options.title,
      description: options.description,
      tone: options.tone ?? 'success',
      action: options.action,
      duration: options.duration ?? (options.action ? 10_000 : 5_000),
    }
    setItems((list) => [...list.slice(-2), item])
    return id
  }, [])

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notificações"
        role="region"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
      >
        {items.map((t) => (
          <ToastCard key={t.id} item={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const [paused, setPaused] = useState(false)
  const remaining = useRef(item.duration)
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(item.duration / 1000))

  useEffect(() => {
    if (paused) return
    const started = Date.now()
    const startRemaining = remaining.current
    const tick = setInterval(() => {
      remaining.current = startRemaining - (Date.now() - started)
      setSecondsLeft(Math.max(0, Math.ceil(remaining.current / 1000)))
      if (remaining.current <= 0) onDismiss()
    }, 250)
    return () => clearInterval(tick)
  }, [paused, onDismiss])

  return (
    <div
      role="status"
      className="pointer-events-auto flex items-start gap-3 rounded-lg border border-border bg-surface p-3 shadow-lg animate-fade-in"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="mt-0.5 shrink-0 [&_svg]:size-5" aria-hidden>
        {ICONS[item.tone]}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-text">{item.title}</p>
        {item.description && <p className="mt-0.5 text-sm text-muted">{item.description}</p>}
        {item.action && (
          <button
            type="button"
            onClick={() => {
              item.action?.onClick()
              onDismiss()
            }}
            className={cx(
              'mt-2 inline-flex items-center gap-1.5 rounded-md border border-primary-border bg-primary-soft px-2.5 py-1 text-sm font-medium text-primary hover:bg-primary hover:text-inverse',
            )}
          >
            <Undo2 aria-hidden className="size-4" />
            {item.action.label}
            <span className="text-xs font-normal opacity-80">({secondsLeft}s)</span>
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="Fechar notificação"
        onClick={onDismiss}
        className="rounded-md p-1 text-muted hover:bg-surface-muted hover:text-text"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  )
}
