import { Dialog } from '../../design-system'

export function VersionHistoryDialog({
  open,
  onClose,
}: {
  open: boolean
  reportId: string
  onClose: () => void
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Histórico de versões">
      Em construção.
    </Dialog>
  )
}
