import { WifiOff } from 'lucide-react'
import { cx } from '../../design-system'
import { useBuilder } from '../report-builder/builderContext'

/** Controles do modo demonstração que não existiriam no produto real. */
export function DemoControls({
  compact = false,
  tone = 'default',
}: {
  compact?: boolean
  tone?: 'default' | 'sidebar'
}) {
  const { failArmed, armFailure } = useBuilder()
  const label = failArmed ? 'Falha armada: próxima resposta' : 'Simular falha do agente'
  return (
    <button
      type="button"
      onClick={armFailure}
      aria-pressed={failArmed}
      aria-label={compact ? label : undefined}
      title="A próxima resposta do assistente vai falhar como se a rede tivesse caído."
      className={cx(
        'inline-flex items-center gap-2 rounded-md border text-sm font-medium transition-colors [&_svg]:size-4',
        compact
          ? tone === 'sidebar'
            ? 'size-9 justify-center'
            : 'size-8 justify-center'
          : 'h-9 w-full px-3',
        failArmed
          ? 'border-danger bg-danger text-inverse'
          : compact && tone === 'default'
            ? 'border-border-strong bg-surface text-muted hover:text-text'
            : 'border-sidebar-border bg-transparent text-sidebar-text hover:bg-sidebar-raised',
      )}
    >
      <WifiOff aria-hidden />
      {!compact && label}
    </button>
  )
}
