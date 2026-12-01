import { WifiOff } from 'lucide-react'
import { Button } from '../../design-system'
import { useBuilder } from '../report-builder/builderContext'

/** Controles do modo demonstração que não existiriam no produto real. */
export function DemoControls() {
  const { failArmed, armFailure } = useBuilder()
  return (
    <Button
      size="sm"
      variant={failArmed ? 'danger' : 'ghost'}
      icon={<WifiOff />}
      onClick={armFailure}
      aria-pressed={failArmed}
      title="A próxima resposta do assistente vai falhar como se a rede tivesse caído."
    >
      {failArmed ? 'Falha armada: próxima resposta' : 'Simular falha do agente'}
    </Button>
  )
}
