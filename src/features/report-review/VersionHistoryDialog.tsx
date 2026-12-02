import { CheckCircle2, History, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { AiMark, Badge, Banner, Button, Dialog, useToast } from '../../design-system'
import { formatDateTime } from '../../domain/dates'
import { lockForUser } from '../../domain/draft'
import { analyzeImpact } from '../../domain/impact'
import { canEditReport, canOverwrite, userName } from '../../domain/permissions'
import type { Version } from '../../domain/types'
import { auditEvent, nowIso } from '../../state/audit'
import {
  findQuery,
  findReport,
  latestVersion,
  restoreVersion,
  summarizeChanges,
} from '../../state/operations'
import { useApp } from '../../state/store'
import { useBuilder } from '../report-builder/builderContext'

export function VersionHistoryDialog({
  open,
  reportId,
  onClose,
}: {
  open: boolean
  reportId: string
  onClose: () => void
}) {
  const { state: app, user, commit, undo } = useApp()
  const builder = useBuilder()
  const { toast } = useToast()
  const [target, setTarget] = useState<Version | null>(null)

  const report = findReport(app.data, reportId)
  const query = report && findQuery(app.data, report.queryId)
  if (!report || !query) return null

  const versions = [...query.versions].reverse()
  const current = latestVersion(query)
  const impact = analyzeImpact(report, app.data.reports, user)
  const editable = canEditReport(user, report)
  const overwriteOk =
    impact.affected.length === 0 ||
    canOverwrite(user, { ownerId: query.ownerId, usedByOthers: impact.usedByOthers })
  const restoreReason = !editable
    ? 'Só quem pode editar este relatório pode restaurar versões.'
    : !overwriteOk
      ? 'A consulta é compartilhada com relatórios de outras pessoas; sua função não pode alterá-la.'
      : null

  const confirmRestore = () => {
    if (!target) return
    const now = nowIso()
    const before = {
      reportId: builder.state.reportId,
      draft: builder.state.draft,
      baseDraft: builder.state.baseDraft,
      name: builder.state.name,
      nameEditedByUser: builder.state.nameEditedByUser,
      description: builder.state.description,
      module: builder.state.module,
    }
    const result = restoreVersion(app.data, {
      user,
      now,
      queryId: query.id,
      versionId: target.id,
    })
    const affectedNote = impact.affected.length
      ? ` Também afeta: ${impact.affected.map((r) => r.name).join(', ')}.`
      : ''
    const undoId = commit(
      `restauração da versão ${target.number} de "${report.name}"`,
      result.data,
      [
        auditEvent(
          user,
          'restauracao',
          `Restaurou a versão ${target.number} de "${report.name}" (nova versão ${result.version.number}).${affectedNote}`,
          { reportId: report.id, at: now },
        ),
      ],
    )
    builder.markSaved({
      reportId: report.id,
      draft: lockForUser(result.version.draft, user),
      name: report.name,
      description: report.description,
      module: report.module,
    })
    setTarget(null)
    onClose()
    toast({
      title: `Versão ${target.number} restaurada`,
      description: `Salva como versão ${result.version.number}. Nada foi apagado do histórico.`,
      action: {
        label: 'Desfazer',
        onClick: () => {
          if (undo(undoId)) builder.markSaved(before)
        },
      },
    })
  }

  return (
    <>
      <Dialog
        open={open && !target}
        onClose={onClose}
        variant="drawer"
        title="Histórico de versões"
        description={`${report.name} · consulta "${query.name}"`}
      >
        <div className="flex flex-col gap-3">
          {impact.affected.length > 0 && (
            <Banner tone="warning">
              Esta consulta é compartilhada com {impact.affected.length}{' '}
              {impact.affected.length === 1 ? 'outro relatório' : 'outros relatórios'}: restaurar
              uma versão também os afeta.
            </Banner>
          )}
          <ol
            className="flex flex-col gap-3"
            aria-label="Versões, da mais recente para a mais antiga"
          >
            {versions.map((v) => {
              const isCurrent = v.id === current.id
              return (
                <li key={v.id} className="rounded-lg border border-border bg-surface p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <History aria-hidden className="size-4 text-muted" />
                      <span className="text-sm font-semibold text-text">Versão {v.number}</span>
                      {isCurrent && <Badge tone="primary">Atual</Badge>}
                      {v.createdWithAi && (
                        <Badge
                          tone="ai"
                          icon={<AiMark label={null} className="h-3.5 px-0.5 text-[9px]" />}
                        >
                          Criado com IA
                        </Badge>
                      )}
                      {v.reviewedBy && (
                        <Badge tone="success" icon={<CheckCircle2 />}>
                          Revisado por {userName(v.reviewedBy)}
                        </Badge>
                      )}
                    </div>
                    {!isCurrent && (
                      <Button
                        size="sm"
                        icon={<RotateCcw />}
                        onClick={() => setTarget(v)}
                        disabled={Boolean(restoreReason)}
                        disabledReason={restoreReason}
                        aria-label={`Restaurar a versão ${v.number}`}
                      >
                        Restaurar esta versão
                      </Button>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {formatDateTime(v.createdAt)} · por {userName(v.authorId)} · {v.summary}
                  </p>
                  <ul className="mt-2 list-disc pl-5 text-xs text-text">
                    {v.changes.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </li>
              )
            })}
          </ol>
        </div>
      </Dialog>

      {target && (
        <Dialog
          open
          role="alertdialog"
          size="sm"
          onClose={() => setTarget(null)}
          title={`Restaurar a versão ${target.number}?`}
          description="O conteúdo dessa versão vira uma versão nova. O histórico é mantido e você poderá desfazer."
          footer={
            <>
              <Button onClick={() => setTarget(null)}>Cancelar</Button>
              <Button variant="primary" icon={<RotateCcw />} onClick={confirmRestore}>
                Restaurar
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-3 text-sm">
            <div>
              <p className="font-semibold text-text">O que muda em relação à versão atual:</p>
              <ul className="mt-1 list-disc pl-5 text-muted">
                {summarizeChanges(current.draft, target.draft).map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            {impact.affected.length > 0 && (
              <Banner tone="warning" title="Também serão afetados">
                {impact.affected.map((r) => r.name).join(', ')}
              </Banner>
            )}
          </div>
        </Dialog>
      )}
    </>
  )
}
