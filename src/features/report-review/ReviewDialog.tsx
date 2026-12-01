import { useMemo } from 'react'
import { Dialog, useToast } from '../../design-system'
import { MODULES } from '../../data/fixtures'
import { analyzeImpact } from '../../domain/impact'
import { canEditReport } from '../../domain/permissions'
import type { AuditEvent } from '../../domain/types'
import { auditEvent, nowIso } from '../../state/audit'
import {
  createReport,
  finalizeDraft,
  findQuery,
  findReport,
  latestVersion,
  publishReport,
  saveVersion,
  summarizeChanges,
  type DataState,
} from '../../state/operations'
import { useApp } from '../../state/store'
import { useBuilder } from '../report-builder/builderContext'
import { ReviewPanel, type SaveRequest } from './ReviewPanel'

export function ReviewDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state: app, user, commit, undo } = useApp()
  const builder = useBuilder()
  const { toast } = useToast()
  const b = builder.state

  const report = b.reportId ? (findReport(app.data, b.reportId) ?? null) : null
  const query = report ? findQuery(app.data, report.queryId) : undefined
  const impact = report
    ? analyzeImpact(report, app.data.reports, user)
    : { affected: [], usedByOthers: false }
  const modules = useMemo(
    () => [...new Set([...MODULES, ...app.data.reports.map((r) => r.module)])].sort(),
    [app.data.reports],
  )
  const hasChanges = useMemo(() => {
    if (!query) return true
    const changes = summarizeChanges(latestVersion(query).draft, finalizeDraft(b.draft))
    return !(changes.length === 1 && changes[0] === 'Sem alterações na consulta')
  }, [query, b.draft])

  const save = (req: SaveRequest) => {
    const now = nowIso()
    const aiNote = b.createdWithAi ? ` (criado com IA, revisado por ${user.name})` : ''
    const before = {
      reportId: b.reportId,
      draft: b.draft,
      baseDraft: b.baseDraft,
      createdWithAi: b.createdWithAi,
      name: b.name,
      nameEditedByUser: b.nameEditedByUser,
      description: b.description,
      module: b.module,
    }
    const events: AuditEvent[] = []
    let data: DataState = app.data
    let reportId: string
    let label: string

    const editsExisting = report && canEditReport(user, report) && req.mode !== 'personal'
    if (!editsExisting) {
      const created = createReport(data, {
        user,
        now,
        createdWithAi: b.createdWithAi,
        name: req.name,
        description: req.description,
        module: req.module,
        draft: b.draft,
        publishTo: req.mode === 'publish' ? req.group : null,
      })
      data = created.data
      reportId = created.reportId
      label = `criação de "${req.name}"`
      events.push(
        auditEvent(
          user,
          'salvamento',
          `Criou o relatório ${req.mode === 'publish' ? '' : 'pessoal '}"${req.name}"${report ? ` como cópia de "${report.name}"` : ''}${aiNote}.`,
          { reportId, at: now },
        ),
      )
      if (req.mode === 'publish' && req.group) {
        events.push(
          auditEvent(user, 'publicacao', `Publicou "${req.name}" para o grupo ${req.group}.`, {
            reportId,
            at: now,
          }),
        )
      }
    } else {
      const saved = saveVersion(data, {
        user,
        now,
        createdWithAi: b.createdWithAi,
        reportId: report.id,
        draft: b.draft,
        name: req.name,
        description: req.description,
        strategy: req.strategy,
      })
      data = saved.data
      reportId = report.id
      label = `alteração de "${req.name}"`
      if (req.strategy === 'overwrite' && impact.affected.length > 0) {
        events.push(
          auditEvent(
            user,
            'sobrescrita',
            `Sobrescreveu a consulta compartilhada de "${report.name}", afetando: ${impact.affected.map((r) => r.name).join(', ')}${aiNote}.`,
            { reportId, at: now },
          ),
        )
      } else {
        events.push(
          auditEvent(
            user,
            'salvamento',
            impact.affected.length > 0
              ? `Salvou "${req.name}" com uma nova consulta (os outros ${impact.affected.length} relatórios não foram afetados)${aiNote}.`
              : `Salvou nova versão de "${req.name}"${aiNote}. Mudanças: ${saved.changes.join('; ')}.`,
            { reportId, at: now },
          ),
        )
      }
      if (req.mode === 'publish' && req.group) {
        data = publishReport(data, reportId, req.group, now)
        events.push(
          auditEvent(user, 'publicacao', `Publicou "${req.name}" para o grupo ${req.group}.`, {
            reportId,
            at: now,
          }),
        )
      }
    }

    const undoId = commit(label, data, events)
    const finalDraft = finalizeDraft(b.draft)
    builder.markSaved({
      reportId,
      draft: finalDraft,
      name: req.name,
      description: req.description,
      module: req.module,
    })
    onClose()
    toast({
      title: req.mode === 'publish' ? `Relatório publicado para ${req.group}` : 'Relatório salvo',
      description: req.name,
      tone: 'success',
      action: {
        label: 'Desfazer',
        onClick: () => {
          if (undo(undoId)) builder.markSaved(before)
        },
      },
    })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="drawer"
      title="Revisar e salvar"
      description="Confira o que a IA sugeriu. Salvar e publicar são decisões suas."
    >
      <ReviewPanel
        user={user}
        draft={b.draft}
        name={b.name}
        description={b.description}
        module={b.module}
        modules={modules}
        report={report}
        affected={impact.affected}
        usedByOthers={impact.usedByOthers}
        queryOwnerId={query?.ownerId ?? null}
        hasChanges={hasChanges}
        onCancel={onClose}
        onConfirm={save}
      />
    </Dialog>
  )
}
