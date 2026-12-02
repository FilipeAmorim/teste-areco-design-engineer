import { Globe2, Info, Lock, Save, Sparkles, User as UserIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  Badge,
  Banner,
  Button,
  Checkbox,
  cx,
  Field,
  Input,
  Select,
  Textarea,
  Tooltip,
} from '../../design-system'
import {
  describeBlock,
  describeDraft,
  lockedBlocks,
  lowConfidencePending,
  pendingAiBlocks,
} from '../../domain/draft'
import {
  canEditReport,
  canOverwrite,
  canPublish,
  overwriteDeniedReason,
  publishableGroups,
  publishDeniedReason,
} from '../../domain/permissions'
import type { QueryDraft, Report, User } from '../../domain/types'
import { OverwriteConfirmDialog } from './OverwriteConfirmDialog'

export type SaveMode = 'personal' | 'version' | 'publish'
export type SaveStrategy = 'fork' | 'overwrite'

export interface SaveRequest {
  mode: SaveMode
  group: string | null
  strategy: SaveStrategy
  name: string
  description: string
  module: string
}

export interface ReviewPanelProps {
  user: User
  draft: QueryDraft
  name: string
  description: string
  module: string
  modules: string[]
  /** Relatório existente sendo editado (null = novo). */
  report: Report | null
  /** Outros relatórios que usam a mesma consulta. */
  affected: Report[]
  usedByOthers: boolean
  queryOwnerId: string | null
  /** A consulta mudou em relação à versão salva? */
  hasChanges: boolean
  onCancel: () => void
  onConfirm: (request: SaveRequest) => void
}

function Option({
  checked,
  disabled,
  onChange,
  title,
  description,
  icon,
  badge,
  disabledReason,
  name,
  value,
  children,
}: {
  checked: boolean
  disabled?: boolean
  onChange: () => void
  title: string
  description: string
  icon: ReactNode
  badge?: ReactNode
  disabledReason?: string | null
  name: string
  value: string
  children?: ReactNode
}) {
  return (
    <div
      className={cx(
        'rounded-md border p-3',
        checked ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
        disabled && 'opacity-70',
      )}
    >
      <label
        className={cx('flex items-start gap-3', disabled ? 'cursor-not-allowed' : 'cursor-pointer')}
      >
        <input
          type="radio"
          name={name}
          value={value}
          checked={checked}
          disabled={disabled}
          onChange={onChange}
          className="mt-1 size-4 accent-primary"
        />
        <span className="mt-0.5 text-muted [&_svg]:size-4" aria-hidden>
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-text">
            {title}
            {badge}
          </span>
          <span className="mt-0.5 block text-xs text-muted">{description}</span>
          {disabled && disabledReason && (
            <span className="mt-1 flex items-center gap-1 text-xs font-medium text-locked">
              <Lock aria-hidden className="size-3" />
              {disabledReason}
            </span>
          )}
        </span>
        {disabled && disabledReason && (
          <Tooltip content={disabledReason}>
            <span tabIndex={0} aria-label="Por que está desabilitado?" className="text-muted">
              <Info aria-hidden className="size-4" />
            </span>
          </Tooltip>
        )}
      </label>
      {checked && children && <div className="mt-3 pl-7">{children}</div>}
    </div>
  )
}

/**
 * Revisão final antes de salvar. Componente sem estado global: recebe tudo por props,
 * e devolve a decisão da pessoa em `onConfirm`. Nenhuma decisão aqui é tomada pela IA.
 */
export function ReviewPanel({
  user,
  draft,
  name: initialName,
  description: initialDescription,
  module: initialModule,
  modules,
  report,
  affected,
  usedByOthers,
  queryOwnerId,
  hasChanges,
  onCancel,
  onConfirm,
}: ReviewPanelProps) {
  const editable = report ? canEditReport(user, report) : false
  const groups = publishableGroups(user)
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription)
  const [module, setModule] = useState(initialModule)
  const [mode, setMode] = useState<SaveMode>(editable ? 'version' : 'personal')
  const [group, setGroup] = useState<string>(groups[0] ?? '')
  const [strategy, setStrategy] = useState<SaveStrategy>('fork')
  const [reviewed, setReviewed] = useState<Set<string>>(new Set())
  const [confirming, setConfirming] = useState(false)

  const low = lowConfidencePending(draft)
  const otherPending = pendingAiBlocks(draft).filter((b) => b.confidence !== 'baixa')
  const locked = lockedBlocks(draft)
  const unreviewed = low.filter((b) => !reviewed.has(b.id))
  const touchesQuery = Boolean(report) && editable && mode !== 'personal'
  const showImpact = touchesQuery && affected.length > 0
  const overwriteCtx = { ownerId: queryOwnerId ?? user.id, usedByOthers }
  const effectiveStrategy: SaveStrategy = showImpact ? strategy : 'overwrite'
  const metaChanged =
    report !== null && (name.trim() !== report.name || description.trim() !== report.description)

  const blockers: string[] = []
  if (!name.trim()) blockers.push('Dê um nome ao relatório.')
  if (locked.length)
    blockers.push(
      `Remova ${locked.length === 1 ? 'o bloco bloqueado' : `os ${locked.length} blocos bloqueados`} na proposta.`,
    )
  if (unreviewed.length)
    blockers.push(
      `Confirme ${unreviewed.length === 1 ? 'o ponto' : `os ${unreviewed.length} pontos`} de baixa confiança.`,
    )
  if (mode === 'publish' && !canPublish(user, group))
    blockers.push(publishDeniedReason(user) ?? 'Sem permissão para publicar.')
  if (showImpact && strategy === 'overwrite' && !canOverwrite(user, overwriteCtx)) {
    blockers.push(overwriteDeniedReason(user, overwriteCtx) ?? 'Sem permissão para sobrescrever.')
  }
  if (mode === 'version' && !hasChanges && !metaChanged)
    blockers.push('Nada mudou desde a última versão.')

  const request: SaveRequest = {
    mode,
    group: mode === 'publish' ? group : null,
    strategy: effectiveStrategy,
    name: name.trim(),
    description: description.trim(),
    module,
  }

  const submit = () => {
    if (blockers.length) return
    if (showImpact && strategy === 'overwrite') setConfirming(true)
    else onConfirm(request)
  }

  const publishReason = publishDeniedReason(user)

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="review-summary" className="flex flex-col gap-2">
        <h3 id="review-summary" className="text-sm font-semibold text-text">
          O que este relatório faz
        </h3>
        <p className="rounded-md border border-border bg-surface-muted p-3 text-sm text-text">
          {describeDraft(draft)}
        </p>
      </section>

      {locked.length > 0 && (
        <Banner tone="danger" title="Há blocos bloqueados" role="alert">
          {locked.map((b) => describeBlock(b)).join(', ')}. Volte à proposta e remova-os, pois
          campos sem acesso nunca são salvos.
        </Banner>
      )}

      {(low.length > 0 || otherPending.length > 0) && (
        <section aria-labelledby="review-ai" className="flex flex-col gap-2">
          <h3 id="review-ai" className="flex items-center gap-2 text-sm font-semibold text-text">
            <Sparkles aria-hidden className="size-4 text-ai" />
            Sugestões da IA ainda não revisadas
          </h3>
          {low.length > 0 && (
            <div className="flex flex-col gap-2 rounded-md border border-warning-border bg-warning-soft p-3">
              <p className="text-sm text-text">
                <strong>Baixa confiança:</strong> confirme cada ponto para poder salvar.
              </p>
              {low.map((b) => (
                <div key={b.id} className="rounded-md bg-surface p-2.5">
                  <p className="text-sm font-medium text-text">{describeBlock(b)}</p>
                  {b.reason && <p className="mt-0.5 text-xs text-muted">{b.reason}</p>}
                  <Checkbox
                    className="mt-2"
                    label="Revisei e aceito"
                    checked={reviewed.has(b.id)}
                    onChange={(e) => {
                      const next = new Set(reviewed)
                      if (e.target.checked) next.add(b.id)
                      else next.delete(b.id)
                      setReviewed(next)
                    }}
                  />
                </div>
              ))}
            </div>
          )}
          {otherPending.length > 0 && (
            <div className="rounded-md border border-ai-border bg-ai-soft p-3 text-sm">
              <p className="text-text">
                {otherPending.length} {otherPending.length === 1 ? 'sugestão' : 'sugestões'} de
                confiança alta/média {otherPending.length === 1 ? 'será marcada' : 'serão marcadas'}{' '}
                como revisada por {user.name} ao salvar:
              </p>
              <ul className="mt-1 list-disc pl-5 text-xs text-muted">
                {otherPending.map((b) => (
                  <li key={b.id}>{describeBlock(b)}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="review-meta" className="flex flex-col gap-3">
        <h3 id="review-meta" className="text-sm font-semibold text-text">
          Identificação
        </h3>
        <Field
          label="Nome do relatório"
          required
          error={!name.trim() ? 'O nome é obrigatório.' : null}
        >
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              aria-required
            />
          )}
        </Field>
        <Field label="Descrição" hint="Ajuda outras pessoas a entender para que serve.">
          {({ id, describedBy }) => (
            <Textarea
              id={id}
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-describedby={describedBy}
            />
          )}
        </Field>
        <Field label="Módulo">
          {({ id }) => (
            <Select
              id={id}
              value={module}
              onChange={(e) => setModule(e.target.value)}
              options={modules.map((m) => ({ value: m, label: m }))}
            />
          )}
        </Field>
      </section>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold text-text">Como salvar</legend>
        {report && editable && (
          <Option
            name="mode"
            value="version"
            checked={mode === 'version'}
            onChange={() => setMode('version')}
            icon={<Save />}
            title="Salvar como nova versão"
            badge={<Badge tone="success">Recomendado</Badge>}
            description={`Atualiza "${report.name}". A versão anterior fica no histórico e pode ser restaurada.`}
          />
        )}
        <Option
          name="mode"
          value="personal"
          checked={mode === 'personal'}
          onChange={() => setMode('personal')}
          icon={<UserIcon />}
          title={report ? 'Salvar como relatório pessoal (cópia)' : 'Salvar como relatório pessoal'}
          badge={!report ? <Badge tone="success">Recomendado</Badge> : undefined}
          description={
            report
              ? 'Cria uma cópia só sua. O relatório original não muda.'
              : 'Só você vê. Você pode publicar depois.'
          }
        />
        <Option
          name="mode"
          value="publish"
          checked={mode === 'publish'}
          onChange={() => setMode('publish')}
          disabled={!canPublish(user) || (Boolean(report) && !editable)}
          disabledReason={
            publishReason ?? (report && !editable ? 'Você só pode publicar relatórios seus.' : null)
          }
          icon={<Globe2 />}
          title="Publicar para grupo"
          description="Disponibiliza o relatório para todas as pessoas do grupo escolhido."
        >
          <Field label="Grupo">
            {({ id }) => (
              <Select
                id={id}
                value={group}
                onChange={(e) => setGroup(e.target.value)}
                options={groups.map((g) => ({ value: g, label: g }))}
                className="max-w-xs"
              />
            )}
          </Field>
        </Option>
      </fieldset>

      {showImpact && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold text-text">Análise de impacto</legend>
          <Banner
            tone="warning"
            title={`A consulta é usada por mais ${affected.length} ${affected.length === 1 ? 'relatório' : 'relatórios'}`}
          >
            <ul className="mt-1 list-disc pl-5">
              {affected.map((r) => (
                <li key={r.id}>
                  {r.name}
                  {r.visibility === 'publicado' && ` (publicado para ${r.publishedTo.join(', ')})`}
                </li>
              ))}
            </ul>
          </Banner>
          <Option
            name="strategy"
            value="fork"
            checked={strategy === 'fork'}
            onChange={() => setStrategy('fork')}
            icon={<Save />}
            title="Salvar como nova consulta (não afeta os outros)"
            badge={<Badge tone="success">Recomendado</Badge>}
            description={`Só "${report?.name}" passa a usar a consulta alterada.`}
          />
          <Option
            name="strategy"
            value="overwrite"
            checked={strategy === 'overwrite'}
            onChange={() => setStrategy('overwrite')}
            disabled={!canOverwrite(user, overwriteCtx)}
            disabledReason={overwriteDeniedReason(user, overwriteCtx)}
            icon={<Globe2 />}
            title={`Sobrescrever a consulta compartilhada (afeta ${affected.length})`}
            description="Todos os relatórios acima passam a mostrar o novo resultado. Exige confirmação."
          />
        </fieldset>
      )}

      <div className="sticky bottom-0 -mx-5 -mb-4 flex flex-col gap-2 border-t border-border bg-surface px-5 py-3">
        {blockers.length > 0 && (
          <ul
            aria-label="Pendências para salvar"
            className="flex flex-col gap-0.5 text-xs text-warning"
          >
            {blockers.map((b) => (
              <li key={b}>• {b}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onCancel}>Voltar à proposta</Button>
          <Button
            variant="primary"
            icon={mode === 'publish' ? <Globe2 /> : <Save />}
            disabled={blockers.length > 0}
            disabledReason={blockers.length ? blockers.join(' ') : null}
            onClick={submit}
          >
            {mode === 'publish'
              ? `Publicar para ${group}`
              : mode === 'version'
                ? 'Salvar nova versão'
                : 'Salvar relatório'}
          </Button>
        </div>
      </div>

      {confirming && report && (
        <OverwriteConfirmDialog
          open
          reportName={report.name}
          affected={affected}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            onConfirm(request)
          }}
        />
      )}
    </div>
  )
}
