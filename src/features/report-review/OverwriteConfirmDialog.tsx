import { AlertTriangle } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button, Dialog, Field, Input } from '../../design-system'
import type { Report } from '../../domain/types'

export interface OverwriteConfirmDialogProps {
  open: boolean
  /** Nome que a pessoa precisa digitar para confirmar. */
  reportName: string
  affected: Report[]
  onCancel: () => void
  onConfirm: () => void
}

/**
 * Confirmação forte para uma ação que afeta outras pessoas: exige digitar o nome do relatório.
 * O botão só habilita quando o texto confere exatamente.
 */
export function OverwriteConfirmDialog({
  open,
  reportName,
  affected,
  onCancel,
  onConfirm,
}: OverwriteConfirmDialogProps) {
  const [typed, setTyped] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const matches = typed.trim() === reportName.trim()

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      role="alertdialog"
      size="sm"
      initialFocus={inputRef}
      title="Sobrescrever consulta compartilhada?"
      description={`A alteração vai valer também para ${affected.length} ${affected.length === 1 ? 'relatório' : 'relatórios'} de outras pessoas ou grupos.`}
      footer={
        <>
          <Button onClick={onCancel}>Cancelar</Button>
          <Button
            variant="danger"
            disabled={!matches}
            disabledReason={matches ? null : 'Digite o nome do relatório exatamente como aparece.'}
            onClick={onConfirm}
          >
            Sobrescrever
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-soft p-3 text-sm text-text">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
          <div>
            <p className="font-semibold">Serão afetados:</p>
            <ul className="mt-1 list-disc pl-5 text-muted">
              {affected.map((r) => (
                <li key={r.id}>{r.name}</li>
              ))}
            </ul>
            <p className="mt-2 text-muted">
              Você poderá desfazer logo após salvar, e a versão anterior continua no histórico.
            </p>
          </div>
        </div>
        <Field
          label={`Para confirmar, digite o nome do relatório: ${reportName}`}
          hint="Isso evita sobrescritas por engano."
        >
          {({ id, describedBy }) => (
            <Input
              id={id}
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              aria-describedby={describedBy}
              autoComplete="off"
            />
          )}
        </Field>
      </div>
    </Dialog>
  )
}
