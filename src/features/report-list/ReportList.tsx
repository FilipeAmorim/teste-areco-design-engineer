import { Globe2, Link2, Lock, Plus, Search, User as UserIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  AiMark,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Select,
  Table,
  type TableColumn,
} from '../../design-system'
import { MODULES } from '../../data/fixtures'
import { formatDateTime } from '../../domain/dates'
import { normalizeText } from '../../domain/format'
import { queryUsageCounts } from '../../domain/impact'
import { userName } from '../../domain/permissions'
import type { Report } from '../../domain/types'
import { visibleReports } from '../../state/operations'
import { useApp } from '../../state/store'

export interface ReportListProps {
  onNew: () => void
  onOpen: (reportId: string) => void
}

export function ReportList({ onNew, onOpen }: ReportListProps) {
  const { state, user } = useApp()
  const [query, setQuery] = useState('')
  const [module, setModule] = useState('')

  const reports = useMemo(
    () => visibleReports(state.data.reports, user),
    [state.data.reports, user],
  )
  const usage = useMemo(() => queryUsageCounts(state.data.reports), [state.data.reports])
  const modules = useMemo(
    () => [...new Set([...MODULES, ...state.data.reports.map((r) => r.module)])].sort(),
    [state.data.reports],
  )

  const filtered = useMemo(() => {
    const q = normalizeText(query)
    return reports
      .filter((r) => (!module || r.module === module) && (!q || normalizeText(r.name).includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [reports, query, module])

  const columns: TableColumn<Report>[] = [
    {
      key: 'name',
      header: 'Relatório',
      render: (r) => (
        <div className="min-w-56">
          <button
            type="button"
            onClick={() => onOpen(r.id)}
            className="text-left font-semibold text-text group-hover/row:text-primary hover:underline"
          >
            {r.name}
          </button>
          <p className="mt-0.5 text-xs text-muted">{r.description}</p>
        </div>
      ),
    },
    {
      key: 'module',
      header: 'Módulo',
      render: (r) => <span className="text-muted">{r.module}</span>,
    },
    {
      key: 'status',
      header: 'Situação',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.visibility === 'pessoal' ? (
            <Badge icon={<UserIcon />}>Pessoal</Badge>
          ) : (
            <Badge tone="info" icon={<Globe2 />}>
              Publicado · {r.publishedTo.join(', ')}
            </Badge>
          )}
          {r.createdWithAi && (
            <Badge tone="ai" icon={<AiMark label={null} className="h-3.5 px-0.5 text-[9px]" />}>
              Criado com IA
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'usage',
      header: 'Consulta',
      render: (r) => {
        const others = (usage.get(r.queryId) ?? 1) - 1
        return others > 0 ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <Link2 aria-hidden className="size-3.5" />
            Compartilhada com {others} {others === 1 ? 'outro relatório' : 'outros relatórios'}
          </span>
        ) : (
          <span className="text-xs text-muted">Exclusiva</span>
        )
      },
    },
    {
      key: 'owner',
      header: 'Atualizado',
      render: (r) => (
        <div className="text-xs whitespace-nowrap text-muted">
          <div>{formatDateTime(r.updatedAt)}</div>
          <div>por {userName(r.ownerId)}</div>
        </div>
      ),
    },
  ]

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-2xs font-semibold tracking-wider text-muted uppercase">
            Vendas e operações · Consultas
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text">Relatórios</h1>
          <p className="mt-1 text-sm text-muted">
            Distribuidora Horizonte Ltda. (empresa fictícia) · {reports.length} relatórios
            disponíveis para {user.name}
          </p>
        </div>
        <Button variant="primary" icon={<Plus />} onClick={onNew}>
          Novo relatório com assistente
        </Button>
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
          <Field label="Buscar por nome" className="min-w-60 flex-1">
            {({ id }) => (
              <div className="relative">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
                />
                <Input
                  id={id}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ex.: carteira de pedidos"
                  className="pl-9"
                />
              </div>
            )}
          </Field>
          <Field label="Módulo" className="w-full sm:w-52">
            {({ id }) => (
              <Select
                id={id}
                value={module}
                onChange={(v) => setModule(v)}
                options={[
                  { value: '', label: 'Todos os módulos' },
                  ...modules.map((m) => ({ value: m, label: m })),
                ]}
              />
            )}
          </Field>
        </div>
        <p className="sr-only" aria-live="polite">
          {filtered.length} relatórios encontrados
        </p>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Search />}
            title="Nenhum relatório encontrado"
            description={
              query
                ? `Nenhum relatório com "${query}" no nome${module ? ` no módulo ${module}` : ''}. Que tal pedir ao assistente?`
                : 'Não há relatórios neste módulo.'
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    setQuery('')
                    setModule('')
                  }}
                >
                  Limpar filtros
                </Button>
                <Button size="sm" variant="primary" icon={<Plus />} onClick={onNew}>
                  Criar com o assistente
                </Button>
              </div>
            }
          />
        ) : (
          <Table
            caption="Relatórios disponíveis"
            columns={columns}
            rows={filtered}
            rowKey={(r) => r.id}
            onRowClick={(r) => onOpen(r.id)}
            rowClassName={() => 'group/row'}
          />
        )}
      </Card>

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Lock aria-hidden className="size-3.5" />A lista mostra apenas seus relatórios pessoais e os
        publicados para os seus grupos.
      </p>
    </div>
  )
}
