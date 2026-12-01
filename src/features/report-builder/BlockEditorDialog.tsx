import { useMemo, useState, type FormEvent } from 'react'
import { Button, Dialog, Field, Input, Select, type SelectOption } from '../../design-system'
import { PERIOD_LABELS, PERIOD_PRESETS, periodDescription } from '../../domain/dates'
import {
  AGGREGATION_LABELS,
  fieldBlock,
  filterBlock,
  groupBlock,
  OPERATOR_LABELS,
  sortBlock,
  sourceBlock,
} from '../../domain/draft'
import { visibleSchema } from '../../domain/permissions'
import type {
  Aggregation,
  Block,
  BlockKind,
  Field as SchemaField,
  FieldId,
  FilterOperator,
  SortDirection,
  SourceId,
  User,
} from '../../domain/types'

const KIND_TITLES: Record<BlockKind, string> = {
  source: 'fonte',
  field: 'campo',
  filter: 'filtro',
  group: 'agrupamento',
  sort: 'ordenação',
}

const NUMERIC = new Set(['number', 'currency', 'percent'])

function operatorsFor(field: SchemaField | undefined): FilterOperator[] {
  if (!field) return ['eq']
  if (field.type === 'enum') return ['eq', 'neq']
  if (field.type === 'date') return ['period', 'gte', 'lte']
  if (NUMERIC.has(field.type)) return ['gt', 'gte', 'lt', 'lte', 'eq']
  return ['contains', 'eq', 'neq']
}

function aggregationsFor(field: SchemaField | undefined): Aggregation[] {
  if (!field) return []
  return NUMERIC.has(field.type) ? ['sum', 'avg', 'min', 'max', 'count'] : ['count']
}

export interface BlockEditorDialogProps {
  open: boolean
  mode: 'add' | 'edit'
  kind: BlockKind
  block?: Block | null
  user: User
  onClose: () => void
  onSave: (block: Block) => void
}

/** Edição manual de um bloco, sem IA. Só lista fontes e campos que a pessoa pode ver. */
export function BlockEditorDialog(props: BlockEditorDialogProps) {
  // Remonta o formulário a cada abertura para começar do bloco certo.
  if (!props.open) return null
  return <BlockEditorForm key={`${props.mode}-${props.block?.id ?? props.kind}`} {...props} />
}

function BlockEditorForm({ mode, kind, block, user, onClose, onSave }: BlockEditorDialogProps) {
  const schema = useMemo(() => visibleSchema(user), [user])
  const fields = useMemo(
    () =>
      schema.sources.flatMap((s) =>
        s.fields.filter((f) => !f.internal).map((f) => ({ ...f, sourceLabel: s.label })),
      ),
    [schema],
  )
  const fieldOptions: SelectOption[] = fields.map((f) => ({
    value: f.id,
    label: `${f.sourceLabel} · ${f.label}`,
  }))

  const initialField = block && block.kind !== 'source' ? block.fieldId : (fields[0]?.id ?? '')
  const [sourceId, setSourceId] = useState<SourceId>(
    block?.kind === 'source' ? block.sourceId : (schema.sources[0]?.id ?? 'pedidos'),
  )
  const [fieldId, setFieldId] = useState<string>(initialField)
  const [aggregation, setAggregation] = useState<string>(
    block && (block.kind === 'field' || block.kind === 'sort') ? (block.aggregation ?? '') : '',
  )
  const [label, setLabel] = useState(block?.kind === 'field' ? (block.label ?? '') : '')
  const [operator, setOperator] = useState<FilterOperator>(
    block?.kind === 'filter' ? block.operator : 'eq',
  )
  const [value, setValue] = useState<string>(
    block?.kind === 'filter'
      ? Array.isArray(block.value)
        ? block.value.join(', ')
        : String(block.value)
      : '',
  )
  const [direction, setDirection] = useState<SortDirection>(
    block?.kind === 'sort' ? block.direction : 'desc',
  )
  const [error, setError] = useState<string | null>(null)

  const field = fields.find((f) => f.id === fieldId)
  const operators = operatorsFor(field)
  const effectiveOperator = operators.includes(operator) ? operator : operators[0]

  const changeField = (id: string) => {
    setFieldId(id)
    setValue('')
    setAggregation('')
    setError(null)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const agg = (aggregation || undefined) as Aggregation | undefined
    const meta = block
      ? {
          origin: block.origin,
          status: block.status,
          reason: block.reason,
          confidence: block.confidence,
        }
      : { origin: 'user' as const }
    let next: Block
    if (kind === 'source') {
      next = sourceBlock(sourceId, meta)
    } else {
      if (!field) {
        setError('Escolha um campo.')
        return
      }
      const fid = field.id as FieldId
      if (kind === 'field')
        next = { ...fieldBlock(fid, agg, meta), label: label.trim() || undefined }
      else if (kind === 'group') next = groupBlock(fid, meta)
      else if (kind === 'sort') next = sortBlock(fid, direction, agg, meta)
      else {
        if (!value.trim()) {
          setError('Informe o valor do filtro.')
          return
        }
        const parsed = NUMERIC.has(field.type) ? Number(value.replace(',', '.')) : value.trim()
        if (typeof parsed === 'number' && !Number.isFinite(parsed)) {
          setError('Informe um número válido.')
          return
        }
        next = filterBlock(fid, effectiveOperator, parsed, meta)
      }
    }
    onSave(block ? { ...next, id: block.id } : next)
  }

  const title = `${mode === 'add' ? 'Adicionar' : 'Editar'} ${KIND_TITLES[kind]}`

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      description="Edição manual: só aparecem fontes e campos que você pode acessar."
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form="block-editor">
            {mode === 'add' ? 'Adicionar' : 'Salvar alteração'}
          </Button>
        </>
      }
    >
      <form id="block-editor" onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {kind === 'source' ? (
          <Field label="Fonte">
            {({ id }) => (
              <Select
                id={id}
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value as SourceId)}
                options={schema.sources.map((s) => ({ value: s.id, label: s.label }))}
              />
            )}
          </Field>
        ) : (
          <Field label="Campo" error={error && !field ? error : null}>
            {({ id, describedBy, invalid }) => (
              <Select
                id={id}
                value={fieldId}
                onChange={(e) => changeField(e.target.value)}
                options={fieldOptions}
                aria-describedby={describedBy}
                aria-invalid={invalid || undefined}
              />
            )}
          </Field>
        )}

        {(kind === 'field' || kind === 'sort') && field && (
          <Field
            label="Resumo"
            hint={
              kind === 'field'
                ? 'Use um resumo quando o relatório for agrupado.'
                : 'Ordene por um total quando o relatório for agrupado.'
            }
          >
            {({ id, describedBy }) => (
              <Select
                id={id}
                value={aggregation}
                onChange={(e) => setAggregation(e.target.value)}
                aria-describedby={describedBy}
                options={[
                  { value: '', label: 'Nenhum (valor de cada linha)' },
                  ...aggregationsFor(field).map((a) => ({
                    value: a,
                    label: AGGREGATION_LABELS[a],
                  })),
                ]}
              />
            )}
          </Field>
        )}

        {kind === 'field' && (
          <Field label="Nome da coluna (opcional)">
            {({ id }) => (
              <Input
                id={id}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={field?.label}
              />
            )}
          </Field>
        )}

        {kind === 'sort' && (
          <Field label="Direção">
            {({ id }) => (
              <Select
                id={id}
                value={direction}
                onChange={(e) => setDirection(e.target.value as SortDirection)}
                options={[
                  { value: 'desc', label: 'Maior → menor (Z → A)' },
                  { value: 'asc', label: 'Menor → maior (A → Z)' },
                ]}
              />
            )}
          </Field>
        )}

        {kind === 'filter' && field && (
          <>
            <Field label="Condição">
              {({ id }) => (
                <Select
                  id={id}
                  value={effectiveOperator}
                  onChange={(e) => {
                    setOperator(e.target.value as FilterOperator)
                    setValue('')
                  }}
                  options={operators.map((o) => ({ value: o, label: OPERATOR_LABELS[o] }))}
                />
              )}
            </Field>
            <Field label="Valor" error={error && field ? error : null}>
              {({ id, describedBy, invalid }) =>
                effectiveOperator === 'period' ? (
                  <Select
                    id={id}
                    value={value}
                    placeholder="Escolha um período"
                    onChange={(e) => setValue(e.target.value)}
                    aria-describedby={describedBy}
                    aria-invalid={invalid || undefined}
                    options={PERIOD_PRESETS.map((p) => ({
                      value: p,
                      label: periodDescription(p) || PERIOD_LABELS[p],
                    }))}
                  />
                ) : field.type === 'enum' ? (
                  <Select
                    id={id}
                    value={value}
                    placeholder="Escolha um valor"
                    onChange={(e) => setValue(e.target.value)}
                    aria-describedby={describedBy}
                    aria-invalid={invalid || undefined}
                    options={(field.enumValues ?? []).map((v) => ({ value: v, label: v }))}
                  />
                ) : (
                  <Input
                    id={id}
                    type={
                      field.type === 'date' ? 'date' : NUMERIC.has(field.type) ? 'number' : 'text'
                    }
                    inputMode={NUMERIC.has(field.type) ? 'decimal' : undefined}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    aria-describedby={describedBy}
                    aria-invalid={invalid || undefined}
                  />
                )
              }
            </Field>
          </>
        )}
      </form>
    </Dialog>
  )
}
