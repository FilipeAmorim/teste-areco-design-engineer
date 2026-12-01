import { EmptyState } from '../../design-system'

export function BuilderScreen({ onBack }: { onBack: () => void }) {
  return (
    <EmptyState
      title="Construtor em construção"
      action={<button onClick={onBack}>Voltar</button>}
    />
  )
}
