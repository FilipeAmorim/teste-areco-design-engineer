import { CheckCircle2, Info, Undo2, X, XCircle } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { cx } from './cx'
import { hasOpenDialog, subscribeDialogs } from './dialogStack'
import { prefersReducedMotion } from './usePresence'
import { ToastContext, type ToastOptions, type ToastTone } from './toast-context'

interface ToastItem extends Required<Pick<ToastOptions, 'title' | 'tone' | 'duration'>> {
  id: number
  /** Saindo: anima o fade antes de sair do DOM. */
  leaving?: boolean
  description?: string
  action?: ToastOptions['action']
}

const ICONS: Record<ToastTone, ReactNode> = {
  success: <CheckCircle2 className="text-success" />,
  info: <Info className="text-info" />,
  danger: <XCircle className="text-danger" />,
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    const remove = () => setItems((list) => list.filter((t) => t.id !== id))
    if (prefersReducedMotion()) return remove()
    setItems((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)))
    setTimeout(remove, 180)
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

  // Com um diálogo aberto, nenhum toast pode cobrir o rodapé ou os botões dele:
  // - informativos são dispensados;
  // - os que têm ação (Desfazer) ficam suspensos: ocultos e com o tempo pausado,
  //   e voltam quando o diálogo fecha. Assim o Desfazer nunca se perde.
  const dialogOpen = useSyncExternalStore(subscribeDialogs, hasOpenDialog, () => false)
  useEffect(
    () =>
      subscribeDialogs(() => {
        if (hasOpenDialog()) setItems((list) => list.filter((t) => t.action))
      }),
    [],
  )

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
          <ToastCard key={t.id} item={t} suspended={dialogOpen} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

function ToastCard({
  item,
  suspended,
  onDismiss,
}: {
  item: ToastItem
  suspended: boolean
  onDismiss: () => void
}) {
  const [hovered, setHovered] = useState(false)
  const paused = hovered || suspended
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
      aria-hidden={suspended || undefined}
      data-suspended={suspended || undefined}
      // Suspenso: invisível, mas montado (o tempo e a barra ficam pausados, sem recomeçar).
      style={suspended ? { visibility: 'hidden' } : undefined}
      className={cx(
        'pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-md border border-border border-l-[3px] bg-surface p-3 shadow-lg',
        item.leaving ? 'animate-toast-out' : 'animate-toast-in',
        item.tone === 'success'
          ? 'border-l-success'
          : item.tone === 'danger'
            ? 'border-l-danger'
            : 'border-l-info',
      )}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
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
            {item.action.label}{' '}
            <span className="text-xs font-normal opacity-80">({secondsLeft}s)</span>
          </button>
        )}
      </div>
      {item.action && (
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-primary/60"
          style={{
            animation: `countdown ${item.duration}ms linear forwards`,
            animationPlayState: paused ? 'paused' : 'running',
          }}
        />
      )}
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
