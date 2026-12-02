import { ScrollText, ShieldAlert, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Badge,
  Card,
  EmptyState,
  Field,
  Select,
  Table,
  type TableColumn,
  type Tone,
} from '../../design-system'
import { getUser, USERS } from '../../domain/permissions'
import type { AuditEvent, AuditType } from '../../domain/types'
import { AUDIT_LABELS, SENSITIVE_AUDIT_TYPES } from '../../state/audit'
import { useApp } from '../../state/store'

/** Cabeçalho do grupo: "Hoje", "Ontem" ou a data. */
function dayLabel(iso: string): string {
  const day = new Date(iso)
  const today = new Date()
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  if (sameDay(day, today)) return 'Hoje'
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (sameDay(day, yesterday)) return 'Ontem'
  return day.toLocaleDateString('pt-BR')
}

function toneFor(type: AuditType): Tone {
  if (type === 'sobrescrita' || type === 'recusa_acao_perigosa') return 'danger'
  if (SENSITIVE_AUDIT_TYPES.includes(type) || type === 'falha_agente') return 'warning'
  if (type === 'proposta_gerada') return 'ai'
  if (type === 'salvamento' || type === 'publicacao' || type === 'restauracao') return 'success'
  return 'neutral'
}

export function AuditLog() {
  const { state } = useApp()
  const [person, setPerson] = useState('')
  const [type, setType] = useState('')

  const events = useMemo(
    () =>
      [...state.audit]
        .filter((e) => (!person || e.userId === person) && (!type || e.type === type))
        .sort((a, b) => b.at.localeCompare(a.at)),
    [state.audit, person, type],
  )

  const columns: TableColumn<AuditEvent>[] = [
    {
      key: 'at',
      header: 'Hora',
      render: (e) => (
        <span className="text-xs whitespace-nowrap text-muted tabular-nums">
          {new Date(e.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </span>
      ),
    },
    {
      key: 'user',
      header: 'Pessoa',
      render: (e) => {
        const u = getUser(e.userId)
        return (
          <div className="whitespace-nowrap">
            <div className="flex items-center gap-1 font-medium">
              {u?.name ?? e.userId}
              {e.highlighted && (
                <Star
                  role="img"
                  aria-label="Ação de consultora de implantação"
                  className="size-3.5 fill-info text-info"
                />
              )}
            </div>
            <div className="text-xs text-muted">{u?.title}</div>
          </div>
        )
      },
    },
    {
      key: 'type',
      header: 'Evento',
      render: (e) => <Badge tone={toneFor(e.type)}>{AUDIT_LABELS[e.type]}</Badge>,
    },
    {
      key: 'description',
      header: 'Descrição',
      render: (e) => <span className="block min-w-72 text-sm">{e.description}</span>,
    },
  ]

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-5 p-4 sm:p-6">
      <div>
        <p className="text-2xs font-semibold tracking-wider text-muted uppercase">
          Segurança · Registro de eventos
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text">Auditoria</h1>
        <p className="mt-1 text-sm text-muted">
          Tudo o que a IA propôs e tudo o que as pessoas decidiram, agrupado por dia. Ações da
          consultora de implantação ficam com fundo destacado e uma estrela.
        </p>
      </div>
      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
          <Field label="Pessoa" className="w-full sm:w-56">
            {({ id }) => (
              <Select
                id={id}
                value={person}
                onChange={(v) => setPerson(v)}
                options={[
                  { value: '', label: 'Todas as pessoas' },
                  ...USERS.map((u) => ({ value: u.id, label: u.name })),
                ]}
              />
            )}
          </Field>
          <Field label="Tipo de evento" className="w-full sm:w-72">
            {({ id }) => (
              <Select
                id={id}
                value={type}
                onChange={(v) => setType(v)}
                options={[
                  { value: '', label: 'Todos os eventos' },
                  ...(Object.keys(AUDIT_LABELS) as AuditType[]).map((t) => ({
                    value: t,
                    label: AUDIT_LABELS[t],
                  })),
                ]}
              />
            )}
          </Field>
          <p className="ml-auto text-sm text-muted" aria-live="polite">
            {events.length} {events.length === 1 ? 'evento' : 'eventos'}
          </p>
        </div>
        {events.length === 0 ? (
          <EmptyState
            icon={<ScrollText />}
            title="Nenhum evento com esses filtros"
            description="Ajuste os filtros de pessoa ou tipo de evento."
          />
        ) : (
          <Table
            caption="Eventos de auditoria, do mais recente para o mais antigo"
            columns={columns}
            rows={events}
            rowKey={(e) => e.id}
            rowClassName={(e) => (e.highlighted ? 'bg-info-soft' : undefined)}
            groupBy={(e) => dayLabel(e.at)}
          />
        )}
      </Card>
      <p className="flex items-start gap-1.5 text-xs text-muted">
        <ShieldAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        Registro somente leitura. No protótipo os eventos ficam em memória; em produção seriam
        gravados no servidor, sem possibilidade de edição ou exclusão, e o acesso a esta tela seria
        restrito.
      </p>
    </div>
  )
}
