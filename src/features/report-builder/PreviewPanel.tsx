import { Code2, Eye, FilterX, ShieldCheck, Table2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  Badge,
  Banner,
  cx,
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
  Table,
  TabPanel,
  Tabs,
  type TableColumn,
} from '../../design-system'
import { describeBlock, lockedBlocks } from '../../domain/draft'
import { formatNumber, formatValue } from '../../domain/format'
import { canSeeSql } from '../../domain/permissions'
import { queryToSql } from '../../domain/queryToSql'
import type { CellValue, QueryDraft, QueryResult } from '../../domain/types'
import { useApp } from '../../state/store'
import { useBuilder } from './builderContext'
import { usePreview } from './usePreview'

const PREVIEW_ROWS = 20

function ResultTable({
  result,
  version,
  changedTotals,
}: {
  result: QueryResult
  /** Muda a cada recálculo: as linhas entram de novo com fade (sem deslize). */
  version: number
  /** Totais que mudaram desde a última prévia: o fundo acende e esmaece. */
  changedTotals: Set<string>
}) {
  const rows = result.rows.slice(0, PREVIEW_ROWS)
  const hasTotals = Object.keys(result.totals).length > 0
  const columns: TableColumn<Record<string, CellValue>>[] = result.columns.map((c, i) => {
    const numeric = c.type === 'number' || c.type === 'currency' || c.type === 'percent'
    return {
      key: c.key,
      header: c.label,
      align: numeric ? 'right' : 'left',
      render: (row) => formatValue(c.type, row[c.key]),
      footer: hasTotals ? (
        c.key in result.totals ? (
          <span
            key={`${version}-${c.key}`}
            className={cx('-mx-1 rounded-sm px-1', changedTotals.has(c.key) && 'animate-flash')}
          >
            {formatValue(c.type, result.totals[c.key])}
          </span>
        ) : i === 0 ? (
          'Total'
        ) : (
          ''
        )
      ) : undefined,
    }
  })
  return (
    <div key={version} className="animate-fade-only">
      <Table
        caption={`Prévia: ${rows.length} de ${result.totalRows} linhas`}
        columns={columns}
        rows={rows}
        rowKey={(_, i) => String(i)}
        className="max-h-[60vh] rounded-md border border-border lg:max-h-none"
      />
    </div>
  )
}

function TableSkeleton() {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border p-3" aria-hidden>
      <Skeleton className="h-6 w-full" />
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="h-4 w-full" />
      ))}
    </div>
  )
}

function SqlView({ draft }: { draft: QueryDraft }) {
  const sql = useMemo(() => {
    try {
      return { ok: true as const, text: queryToSql(draft) }
    } catch (e) {
      return {
        ok: false as const,
        text: e instanceof Error ? e.message : 'Não foi possível gerar o SQL.',
      }
    }
  }, [draft])
  return (
    <div className="flex flex-col gap-2">
      <Banner tone="info" title="Visualização avançada · somente leitura">
        Gerado automaticamente a partir dos blocos. Não pode ser editado nem executado daqui, e é
        sempre uma única instrução SELECT.
      </Banner>
      {sql.ok ? (
        <pre className="overflow-auto rounded-md border border-border bg-surface-muted p-3 font-mono text-xs leading-relaxed text-text">
          <code>{sql.text}</code>
        </pre>
      ) : (
        <ErrorState title="SQL indisponível" description={sql.text} />
      )}
    </div>
  )
}

export function PreviewPanel() {
  const { user } = useApp()
  const builder = useBuilder()
  const { draft } = builder.state
  const preview = usePreview(draft, user)

  // Recálculo: guarda a prévia anterior para saber o que mudou.
  const result = preview.status === 'ready' ? preview.result : null
  const [tracked, setTracked] = useState<{
    result: QueryResult | null
    version: number
    changedTotals: Set<string>
    fresh: boolean
  }>({ result: null, version: 0, changedTotals: new Set(), fresh: false })
  if (result && result !== tracked.result) {
    const before = tracked.result?.totals
    const changedTotals = new Set(
      before ? Object.keys(result.totals).filter((k) => before[k] !== result.totals[k]) : [],
    )
    setTracked({
      result,
      version: tracked.version + 1,
      changedTotals,
      fresh: tracked.result !== null,
    })
  }
  // O selo "Atualizada agora" fica ~2 s.
  useEffect(() => {
    if (!tracked.fresh) return
    const timer = setTimeout(() => setTracked((t) => ({ ...t, fresh: false })), 2000)
    return () => clearTimeout(timer)
  }, [tracked.fresh, tracked.version])
  const showSql = canSeeSql(user)
  const [tab, setTab] = useState<'dados' | 'sql'>('dados')
  const activeTab = showSql ? tab : 'dados'
  const lockedCount = lockedBlocks(draft).length
  const lastFilter = [...draft.filters].reverse().find((f) => !f.locked)

  const data = (
    <div className="flex flex-col gap-3">
      <p className="sr-only" aria-live="polite">
        {preview.status === 'loading' && 'Atualizando a prévia…'}
        {preview.status === 'ready' && `Prévia atualizada: ${preview.result.totalRows} linhas.`}
        {preview.status === 'empty' && 'Prévia sem resultados.'}
        {preview.status === 'error' && 'Erro ao gerar a prévia.'}
      </p>
      {lockedCount > 0 && preview.status !== 'error' && (
        <Banner tone="locked">
          {lockedCount} {lockedCount === 1 ? 'bloco bloqueado ficou' : 'blocos bloqueados ficaram'}{' '}
          de fora da prévia.
        </Banner>
      )}
      {preview.status === 'idle' && (
        <EmptyState
          icon={<Eye />}
          title="A prévia aparece aqui"
          description="Assim que houver uma proposta, você vê as primeiras linhas do resultado com dados fictícios."
        />
      )}
      {preview.status === 'loading' && (
        <>
          <span className="sr-only">Carregando prévia</span>
          <TableSkeleton />
        </>
      )}
      {preview.status === 'error' && (
        <ErrorState title="Não foi possível gerar a prévia" description={preview.message} />
      )}
      {preview.status === 'empty' && (
        <EmptyState
          icon={<FilterX />}
          title="Nenhum registro corresponde aos filtros"
          description={
            lastFilter
              ? `Experimente remover “${describeBlock(lastFilter)}”.`
              : 'Revise os blocos da proposta.'
          }
          action={
            lastFilter && (
              <Button
                size="sm"
                icon={<FilterX />}
                onClick={() => builder.removeBlock(lastFilter.id)}
              >
                Remover este filtro
              </Button>
            )
          }
        />
      )}
      {preview.status === 'ready' && (
        <>
          <p className="text-xs text-muted">
            <strong className="font-semibold text-text">
              {formatNumber(preview.result.totalRows)} linhas
            </strong>
            {tracked.fresh && (
              <span
                key={tracked.version}
                className="ml-2 inline-flex animate-fade-only items-center gap-1 rounded-sm bg-success-soft px-1.5 py-px text-2xs font-semibold text-success"
              >
                <span aria-hidden className="size-1.5 rounded-full bg-success" />
                Atualizada agora
              </span>
            )}
            {preview.result.totalRows > PREVIEW_ROWS && ` · mostrando as primeiras ${PREVIEW_ROWS}`}
            {Object.keys(preview.result.totals).length > 0 &&
              ' · totais no rodapé consideram todas as linhas'}
          </p>
          {preview.result.warnings.map((w) => (
            <Banner key={w} tone="warning">
              {w}
            </Banner>
          ))}
          {preview.result.columns.length === 0 ? (
            <EmptyState
              title="Sem colunas"
              description="Adicione campos à proposta para ver dados."
            />
          ) : (
            <ResultTable
              result={preview.result}
              version={tracked.version}
              changedTotals={tracked.changedTotals}
            />
          )}
        </>
      )}
    </div>
  )

  return (
    <section aria-labelledby="preview-title" className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 id="preview-title" className="flex items-center gap-2 text-sm font-semibold text-text">
          <Table2 aria-hidden className="size-4 text-muted" />
          Prévia
        </h2>
        <Badge>Dados fictícios</Badge>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        {showSql ? (
          <>
            <Tabs
              label="Visualização da prévia"
              idPrefix="preview"
              value={activeTab}
              onChange={setTab}
              items={[
                { id: 'dados', label: 'Dados' },
                {
                  id: 'sql',
                  label: (
                    <span className="inline-flex items-center gap-1">
                      <Code2 aria-hidden className="size-3.5" />
                      Ver SQL (somente leitura)
                    </span>
                  ),
                },
              ]}
            />
            <TabPanel idPrefix="preview" id="dados" active={activeTab === 'dados'}>
              {data}
            </TabPanel>
            <TabPanel idPrefix="preview" id="sql" active={activeTab === 'sql'}>
              <SqlView draft={draft} />
            </TabPanel>
          </>
        ) : (
          <>
            {data}
            <p className="flex items-start gap-1.5 rounded-md bg-surface-muted p-2.5 text-xs text-muted">
              <ShieldCheck aria-hidden className="mt-0.5 size-3.5 shrink-0 text-success" />A
              consulta em SQL é gerada automaticamente a partir dos blocos e é sempre somente
              leitura. A visualização técnica fica disponível para consultores de implantação.
            </p>
          </>
        )}
      </div>
    </section>
  )
}
