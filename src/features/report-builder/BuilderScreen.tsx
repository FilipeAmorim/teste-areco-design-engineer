import { ArrowLeft, History, Link2, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { AiMark, Badge, Banner, Button, Tabs, TabPanel } from '../../design-system'
import { isDraftEmpty, pendingAiBlocks } from '../../domain/draft'
import { analyzeImpact } from '../../domain/impact'
import { canEditReport, userName } from '../../domain/permissions'
import { findReport } from '../../state/operations'
import { useApp } from '../../state/store'
import { ReviewDialog } from '../report-review/ReviewDialog'
import { VersionHistoryDialog } from '../report-review/VersionHistoryDialog'
import { useBuilder } from './builderContext'
import { ChatPanel } from './ChatPanel'
import { PreviewPanel } from './PreviewPanel'
import { ProposalPanel } from './ProposalPanel'
import { useMediaQuery } from './useMediaQuery'

type Pane = 'conversa' | 'proposta' | 'previa'

export function BuilderScreen({ onBack }: { onBack: () => void }) {
  const { state: app, user } = useApp()
  const builder = useBuilder()
  const { state } = builder
  const wide = useMediaQuery('(min-width: 1024px)')
  const [pane, setPane] = useState<Pane>('conversa')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)

  const report = state.reportId ? findReport(app.data, state.reportId) : undefined
  const impact = report ? analyzeImpact(report, app.data.reports, user) : null
  const editable = report ? canEditReport(user, report) : true
  const pending = pendingAiBlocks(state.draft).length
  const hasContent =
    state.draft.fields.some((f) => !f.locked) || state.draft.groups.some((g) => !g.locked)

  const panes = {
    conversa: <ChatPanel />,
    proposta: <ProposalPanel />,
    previa: <PreviewPanel />,
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border bg-surface px-4 py-3">
        <Button size="sm" variant="ghost" icon={<ArrowLeft />} onClick={onBack}>
          Relatórios
        </Button>
        <div className="order-last flex min-w-0 basis-full items-center gap-2 sm:order-none sm:basis-0 sm:flex-1">
          <label htmlFor="report-name" className="sr-only">
            Nome do relatório
          </label>
          <input
            id="report-name"
            value={state.name}
            onChange={(e) => builder.rename(e.target.value)}
            placeholder="Relatório sem nome"
            className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-lg font-semibold text-text placeholder:text-muted hover:border-border focus-visible:border-primary"
          />
          <span className="hidden shrink-0 items-center gap-2 md:flex">
            {!report && <Badge>Rascunho novo</Badge>}
            {state.createdWithAi && (
              <Badge tone="ai" icon={<AiMark label={null} className="h-3.5 px-0.5 text-[9px]" />}>
                Com assistente
              </Badge>
            )}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2 sm:ml-0">
          {report && (
            <Button
              size="sm"
              icon={<History />}
              onClick={() => setHistoryOpen(true)}
              aria-label="Histórico de versões"
            >
              <span className="hidden sm:inline">Histórico de versões</span>
            </Button>
          )}
          <Button
            variant="primary"
            icon={<ShieldCheck />}
            onClick={() => setReviewOpen(true)}
            disabled={!hasContent || state.status === 'thinking'}
            disabledReason={
              !hasContent
                ? 'Adicione ao menos um campo à proposta antes de revisar.'
                : state.status === 'thinking'
                  ? 'Aguarde a resposta do assistente.'
                  : null
            }
          >
            Revisar e salvar
          </Button>
        </div>
      </div>

      {(impact?.affected.length || !editable) && (
        <div className="flex flex-col gap-2 border-b border-border bg-surface px-4 py-2">
          {impact && impact.affected.length > 0 && (
            <Banner
              tone="warning"
              title={`Esta consulta também é usada por ${impact.affected.length} ${impact.affected.length === 1 ? 'outro relatório' : 'outros relatórios'}`}
            >
              <span className="inline-flex items-center gap-1">
                <Link2 aria-hidden className="size-3.5" />
                {impact.affected.map((r) => r.name).join(', ')}. Você decide, ao salvar, se as
                mudanças afetam esses relatórios. O padrão é não afetar.
              </span>
            </Banner>
          )}
          {report && !editable && (
            <Banner tone="info" title={`Relatório de ${userName(report.ownerId)}`}>
              Você pode explorar e ajustar à vontade. Ao salvar, será criada uma cópia pessoal e o
              original não muda.
            </Banner>
          )}
        </div>
      )}

      {wide ? (
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(280px,340px)_minmax(0,1fr)_minmax(0,1.2fr)] grid-rows-[minmax(0,1fr)]">
          <div className="min-h-0 border-r border-border bg-surface">{panes.conversa}</div>
          <div className="min-h-0 border-r border-border bg-bg">{panes.proposta}</div>
          <div className="min-h-0 bg-surface">{panes.previa}</div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col bg-surface">
          <Tabs
            label="Áreas do construtor"
            idPrefix="builder"
            value={pane}
            onChange={setPane}
            className="px-2"
            items={[
              { id: 'conversa', label: 'Conversa' },
              {
                id: 'proposta',
                label: 'Proposta',
                badge: pending > 0 ? <Badge tone="ai">{pending}</Badge> : undefined,
              },
              { id: 'previa', label: 'Prévia' },
            ]}
          />
          {(['conversa', 'proposta', 'previa'] as const).map((id) => (
            <TabPanel
              key={id}
              idPrefix="builder"
              id={id}
              active={pane === id}
              className="min-h-0 flex-1"
            >
              {panes[id]}
            </TabPanel>
          ))}
        </div>
      )}

      {reviewOpen && !isDraftEmpty(state.draft) && (
        <ReviewDialog open onClose={() => setReviewOpen(false)} />
      )}
      {historyOpen && report && (
        <VersionHistoryDialog open reportId={report.id} onClose={() => setHistoryOpen(false)} />
      )}
    </div>
  )
}
