import { Dialog } from '../../design-system'

export function ReviewDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Revisar e salvar">
      Em construção.
    </Dialog>
  )
}
