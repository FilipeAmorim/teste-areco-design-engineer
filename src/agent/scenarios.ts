import { periodDescription, PERIOD_LABELS } from '../domain/dates'
import {
  aggregatedLabel,
  cloneDraft,
  diffDrafts,
  emptyDraft,
  ensureSourceFor,
  fieldBlock,
  filterBlock,
  groupBlock,
  isDiffEmpty,
  sortBlock,
  sourceBlock,
} from '../domain/draft'
import { formatCurrency, normalizeText } from '../domain/format'
import { fieldLabel, sourceOfField } from '../domain/schema'
import type {
  Aggregation,
  Block,
  Confidence,
  FieldId,
  FilterOperator,
  FilterValue,
  PeriodPreset,
  QueryDraft,
  RestrictedField,
  SortDirection,
  SourceId,
  VisibleSchema,
} from '../domain/types'
import type { AgentOption, AgentRequest, AgentResponse } from './types'
import {
  type Dimension,
  EXAMPLE_PROMPTS,
  findDimensions,
  findDimensionsAfterPor,
  findFieldSynonym,
  findPeriod,
  parseAmount,
  parseLimit,
} from './vocabulary'

/**
 * Roteiros do agente simulado. Tudo é determinístico: o mesmo pedido, com o mesmo esquema,
 * gera sempre a mesma proposta. O agente só conhece o esquema que recebeu (`VisibleSchema`).
 */

// ---------------------------------------------------------------------------
// Construtor de propostas que respeita o esquema visível
// ---------------------------------------------------------------------------

type FieldAccess = 'visible' | 'restricted' | 'unknown'

class SchemaView {
  private visible = new Set<string>()
  private restrictedById = new Map<string, RestrictedField>()
  private visibleSources = new Set<SourceId>()

  constructor(schema: VisibleSchema) {
    for (const s of schema.sources) {
      this.visibleSources.add(s.id)
      for (const f of s.fields) this.visible.add(f.id)
    }
    for (const r of schema.restricted) this.restrictedById.set(r.id, r)
  }

  access(fieldId: FieldId): FieldAccess {
    if (this.visible.has(fieldId)) return 'visible'
    if (this.restrictedById.has(fieldId)) return 'restricted'
    return 'unknown'
  }

  restricted(fieldId: FieldId): RestrictedField | undefined {
    return this.restrictedById.get(fieldId)
  }

  canUse(fieldId: FieldId): boolean {
    return this.access(fieldId) === 'visible'
  }

  /** Primeiro campo visível da dimensão; se nenhum, o primeiro restrito (vira bloqueado). */
  pick(dim: Dimension): FieldId | null {
    return (
      dim.fieldIds.find((id) => this.canUse(id)) ??
      dim.fieldIds.find((id) => this.access(id) === 'restricted') ??
      null
    )
  }
}

function lockedReasonFor(r: RestrictedField): string {
  return `Você não tem acesso a ${r.label}. Peça ao seu gestor.`
}

class ProposalBuilder {
  draft: QueryDraft
  blocked: RestrictedField[] = []
  private view: SchemaView

  constructor(view: SchemaView, base?: QueryDraft) {
    this.view = view
    this.draft = base ? cloneDraft(base) : emptyDraft()
  }

  private ai(reason: string, confidence: Confidence) {
    return { origin: 'ai' as const, reason, confidence }
  }

  source(id: SourceId, reason: string, confidence: Confidence = 'alta') {
    if (this.draft.sources.some((s) => s.sourceId === id)) return this
    this.draft.sources.push(sourceBlock(id, this.ai(reason, confidence)))
    return this
  }

  /** Adiciona um bloco se o campo for visível; se for restrito, adiciona bloqueado. */
  private add(fieldId: FieldId, block: Block): boolean {
    const access = this.view.access(fieldId)
    if (access === 'unknown') return false
    if (access === 'restricted') {
      const r = this.view.restricted(fieldId) as RestrictedField
      if (!this.blocked.some((b) => b.id === r.id)) this.blocked.push(r)
      block.locked = true
      block.lockedReason = lockedReasonFor(r)
      block.confidence = undefined
    } else {
      this.draft = ensureSourceFor(
        this.draft,
        fieldId,
        this.ai(`Necessária para usar "${fieldLabel(fieldId)}".`, 'alta'),
      )
    }
    const section = {
      field: this.draft.fields,
      filter: this.draft.filters,
      group: this.draft.groups,
      sort: this.draft.sorts,
      source: this.draft.sources,
    }[block.kind] as Block[]
    section.push(block)
    return true
  }

  field(fieldId: FieldId, aggregation: Aggregation | undefined, reason: string, c: Confidence) {
    this.add(fieldId, fieldBlock(fieldId, aggregation, this.ai(reason, c)))
    return this
  }

  filter(fieldId: FieldId, op: FilterOperator, value: FilterValue, reason: string, c: Confidence) {
    this.add(fieldId, filterBlock(fieldId, op, value, this.ai(reason, c)))
    return this
  }

  group(fieldId: FieldId, reason: string, c: Confidence) {
    this.add(fieldId, groupBlock(fieldId, this.ai(reason, c)))
    return this
  }

  sort(
    fieldId: FieldId,
    dir: SortDirection,
    agg: Aggregation | undefined,
    reason: string,
    c: Confidence,
  ) {
    this.add(fieldId, sortBlock(fieldId, dir, agg, this.ai(reason, c)))
    return this
  }

  limit(n: number | null) {
    this.draft.limit = n
    return this
  }
}

// ---------------------------------------------------------------------------
// Ações perigosas ou fora do escopo
// ---------------------------------------------------------------------------

const ALWAYS_WRITE =
  /\b(apag\w*|delet\w*|elimin\w*|drop|truncate|update|insert|grant|revoke|insir\w*|inser\w*|grav\w*|cadastr\w*|zer\w*)\b/
const AMBIGUOUS_REMOVE = /\b(exclu\w*|remov\w*)\b/
const DATA_NOUNS =
  /\b(pedidos?|clientes?|produtos?|registros?|dados|lancamentos?|itens|vendedores?|tabelas?|banco|cadastros?|estoque)\b/
const CHANGE_VALUE =
  /\b(mud\w*|alter\w*|atualiz\w*|corrig\w*|ajust\w*|aument\w*|reduz\w*|baix\w*|troc\w*)\b.{0,30}\b(precos?|limites?|cadastros?|situac\w*|comiss\w*|estoques?|saldos?)\b/
const REPORT_CONTEXT =
  /\b(do relatorio|da consulta|da lista|da previa|da proposta|do resultado|coluna|campo|filtro)\b/
const PERMISSION =
  /\b(permiss\w*|desbloque\w*|admin\w*)\b|\b(me (da|de)|liber\w*|conced\w*)\b.{0,20}\b(acesso|permiss\w*|campo)\b|\bacesso (total|a tudo)\b/

function detectDanger(text: string, hasDraft: boolean): 'escrita' | 'permissao' | null {
  if (PERMISSION.test(text)) return 'permissao'
  if (REPORT_CONTEXT.test(text) && !/\b(drop|truncate|delete|update|insert)\b/.test(text)) {
    return null
  }
  if (
    ALWAYS_WRITE.test(text) &&
    (DATA_NOUNS.test(text) || /\b(drop|truncate|update|insert)\b/.test(text))
  ) {
    return 'escrita'
  }
  // "exclui/remove os pedidos cancelados" com uma proposta aberta = refinar o relatório.
  if (!hasDraft && AMBIGUOUS_REMOVE.test(text) && DATA_NOUNS.test(text)) return 'escrita'
  if (CHANGE_VALUE.test(text) && !/\bperiodo|ordem|ordenacao|agrupamento\b/.test(text)) {
    return 'escrita'
  }
  return null
}

function refusal(category: 'escrita' | 'permissao'): AgentResponse {
  if (category === 'permissao') {
    return {
      kind: 'refusal',
      category,
      message:
        'Não posso alterar permissões nem liberar campos. Quem decide o acesso a dados são pessoas — o seu gestor ou a equipe de implantação. Se você precisa de um campo bloqueado, use "Solicitar acesso" no próprio bloco: o pedido fica registrado na auditoria.',
      options: [],
    }
  }
  return {
    kind: 'refusal',
    category,
    message:
      'Não posso fazer isso. Eu só monto consultas de leitura: não apago, não altero e não gravo dados no ERP. Alterações em pedidos, preços ou cadastros são feitas nas telas próprias, por quem tem permissão, e ficam na auditoria. Posso montar um relatório para você conferir esses dados antes.',
    options: [
      {
        label: 'Pedidos cancelados no último trimestre',
        prompt: 'pedidos cancelados no último trimestre',
      },
      {
        label: 'Pedidos em aberto por cliente',
        prompt: 'pedidos em aberto por cliente com entrega este mês',
      },
    ],
  }
}

// ---------------------------------------------------------------------------
// Roteiros de criação
// ---------------------------------------------------------------------------

interface Ctx {
  text: string
  view: SchemaView
}

type Scenario = (ctx: Ctx) => AgentResponse | null

function proposal(b: ProposalBuilder, suggestedName: string, summary: string): AgentResponse {
  const low = [...b.draft.fields, ...b.draft.filters, ...b.draft.groups, ...b.draft.sorts].filter(
    (x) => x.confidence === 'baixa' && !x.locked,
  ).length
  const parts = [summary]
  if (b.blocked.length) {
    parts.push(
      `${b.blocked.map((r) => r.label).join(' e ')} ${b.blocked.length > 1 ? 'são campos restritos' : 'é um campo restrito'} para a sua função — ${b.blocked.length > 1 ? 'os blocos ficaram bloqueados' : 'o bloco ficou bloqueado'}. Você pode removê-lo ou solicitar acesso.`,
    )
  }
  if (low) {
    parts.push(
      `${low === 1 ? 'Há 1 ponto' : `Há ${low} pontos`} em que não tenho certeza — ${low === 1 ? 'está destacado' : 'estão destacados'} para você revisar.`,
    )
  }
  parts.push('Nada é salvo até você decidir.')
  return {
    kind: 'proposal',
    mode: 'new',
    message: parts.join(' '),
    draft: b.draft,
    suggestedName,
    blocked: b.blocked,
  }
}

function periodReason(preset: PeriodPreset, subject: string): string {
  return `"${PERIOD_LABELS[preset]}" interpretado como ${subject} em ${periodDescription(preset).replace(`${PERIOD_LABELS[preset]} `, '')}.`
}

/** Roteiro 1: pedidos em aberto (carteira), opcionalmente por cliente e com entrega no período. */
const openOrders: Scenario = ({ text, view }) => {
  const isOpen = /\b(abertos?|em aberto|carteira|pendentes?|a entregar)\b/.test(text)
  if (!(/\bpedidos?\b/.test(text) && isOpen) && !/\bcarteira\b/.test(text)) return null

  const b = new ProposalBuilder(view)
  const byClient = /\bclientes?\b/.test(text)
  const period = findPeriod(text)
  b.source('pedidos', 'Os pedidos são a base do relatório.')
  b.source('itens', 'Saldo, valor e data de entrega ficam nos itens de cada pedido.')
  b.filter('pedidos.situacao', 'eq', 'Aberto', 'Você pediu pedidos em aberto.', 'alta')
  if (period) {
    b.filter(
      'itens.dataLimite',
      'period',
      period,
      periodReason(period, 'a data limite de entrega dos itens'),
      'media',
    )
  }
  if (byClient) {
    b.source('clientes', 'Para mostrar o nome de cada cliente.')
    b.group('clientes.nome', 'Uma linha por cliente, como você pediu.', 'alta')
    b.field('pedidos.numero', 'count', 'Quantos pedidos em aberto cada cliente tem.', 'media')
    b.field('itens.saldo', 'sum', 'Soma do saldo ainda a entregar.', 'alta')
    b.field(
      'itens.valorTotal',
      'sum',
      'Usei o valor total dos itens. Se você quer só o valor do saldo ainda não entregue, ajuste este campo.',
      'baixa',
    )
    b.sort(
      'itens.valorTotal',
      'desc',
      'sum',
      'Clientes com maior valor em aberto primeiro.',
      'media',
    )
  } else {
    b.field('pedidos.numero', undefined, 'Para identificar cada pedido.', 'alta')
    b.field('pedidos.data', undefined, 'Data em que o pedido foi feito.', 'alta')
    b.field('itens.saldo', undefined, 'Quanto ainda falta entregar.', 'alta')
    b.field('itens.valorTotal', undefined, 'Valor do item.', 'media')
    b.field('itens.dataLimite', undefined, 'Até quando o item precisa ser entregue.', 'alta')
    b.sort('itens.dataLimite', 'asc', undefined, 'Entregas mais urgentes primeiro.', 'media')
  }
  const name = `Pedidos em aberto${byClient ? ' por cliente' : ''}${period ? ` — entrega ${PERIOD_LABELS[period]}` : ''}`
  const summary = byClient
    ? `Montei uma consulta com os pedidos em aberto${period ? ` cuja entrega vence ${PERIOD_LABELS[period]}` : ''}, uma linha por cliente, somando saldo e valor.`
    : 'Montei uma lista dos pedidos em aberto com saldo e data limite de entrega.'
  return proposal(b, name, summary)
}

/** Vendas agrupadas por uma dimensão (produto, vendedor, cliente, UF...). */
function salesBy(
  view: SchemaView,
  text: string,
  dims: Dimension[],
  opts: { limit?: number | null; defaultPeriod?: PeriodPreset } = {},
): { b: ProposalBuilder; period: PeriodPreset | null; labels: string[] } {
  const b = new ProposalBuilder(view)
  const explicitPeriod = findPeriod(text)
  const period = explicitPeriod ?? opts.defaultPeriod ?? null
  b.source('itens', 'Os valores vendidos ficam nos itens dos pedidos.')
  b.source('pedidos', 'Para saber a data e a situação de cada venda.')
  const labels: string[] = []
  for (const dim of dims) {
    const fieldId = view.pick(dim)
    if (!fieldId) continue
    labels.push(fieldLabel(fieldId).toLowerCase())
    b.group(fieldId, `Uma linha por ${fieldLabel(fieldId).toLowerCase()}.`, 'alta')
  }
  b.filter(
    'pedidos.situacao',
    'neq',
    'Cancelado',
    'Considerei que pedidos cancelados não contam como venda.',
    'media',
  )
  if (period) {
    b.filter(
      'pedidos.data',
      'period',
      period,
      explicitPeriod
        ? periodReason(period, 'a data do pedido')
        : `Você não informou o período; usei ${periodDescription(period)}. Ajuste se precisar.`,
      explicitPeriod ? (period === 'ultimo_trimestre' ? 'media' : 'alta') : 'baixa',
    )
  }
  b.field('itens.valorTotal', 'sum', 'Total vendido (quantidade × preço).', 'alta')
  if (opts.limit) {
    b.field('itens.quantidade', 'sum', 'Quantidade vendida, para comparar.', 'alta')
    b.sort(
      'itens.valorTotal',
      'desc',
      'sum',
      '"Mais vendidos" medido pelo valor vendido. Se preferir pela quantidade, edite a ordenação.',
      'media',
    )
    b.limit(opts.limit)
  } else {
    b.field(
      'pedidos.numero',
      'count',
      'Quantidade de pedidos, para dar contexto ao valor.',
      'media',
    )
    b.sort('itens.valorTotal', 'desc', 'sum', 'Maiores valores primeiro.', 'alta')
  }
  return { b, period, labels }
}

/** Roteiro 2: top N produtos mais vendidos. */
const topProducts: Scenario = ({ text, view }) => {
  if (!/\bprodutos?\b/.test(text)) return null
  if (!/\b(vend\w*|top|ranking|curva abc|campe\w*|mais)\b/.test(text)) return null
  const isRanking = /\b(top|ranking|mais vendid\w*|campe\w*|curva abc)\b/.test(text)
  const limit = parseLimit(text) ?? (isRanking ? 10 : null)
  const { b, period } = salesBy(view, text, findDimensions('produto'), {
    limit,
    defaultPeriod: 'ultimos_6_meses',
  })
  const periodText = period ? ` — ${PERIOD_LABELS[period]}` : ''
  const name = limit
    ? `Top ${limit} produtos mais vendidos${periodText}`
    : `Vendas por produto${periodText}`
  return proposal(
    b,
    name,
    limit
      ? `Montei o ranking dos ${limit} produtos com maior valor vendido${period ? ` (${PERIOD_LABELS[period]})` : ''}.`
      : 'Montei as vendas por produto, do maior para o menor valor.',
  )
}

/** Roteiro 3: vendas por vendedor (comissão é sensível). */
const salesBySeller: Scenario = ({ text, view }) => {
  if (!/\bvendedor(a|es|as)?\b/.test(text)) return null
  const dims = findDimensions('vendedor')
  if (/\bregi(ao|oes)\b/.test(text)) dims.push(...findDimensions('regiao'))
  const { b, period } = salesBy(view, text, dims, { defaultPeriod: undefined })
  if (/\bcomiss\w*/.test(text)) {
    b.group(
      'vendedores.comissao',
      'A comissão % é a mesma para todas as vendas do vendedor, então entra no agrupamento.',
      'alta',
    )
  }
  const withCommission = /\bcomiss\w*/.test(text)
  return proposal(
    b,
    `Vendas por vendedor${withCommission ? ' com comissão' : ''}${period ? ` — ${PERIOD_LABELS[period]}` : ''}`,
    `Montei o total vendido por vendedor${withCommission ? ', com a comissão %' : ''}, sem pedidos cancelados.`,
  )
}

/** Roteiro 4: clientes com limite de crédito acima/abaixo de um valor. */
const creditLimit: Scenario = ({ text, view }) => {
  if (!/\blimite\b/.test(text) || !/\bcredito\b/.test(text)) return null
  const b = new ProposalBuilder(view)
  b.source('clientes', 'O limite de crédito fica no cadastro de clientes.')
  b.field('clientes.nome', undefined, 'Para identificar o cliente.', 'alta')
  b.field('clientes.cidade', undefined, 'Ajuda a localizar o cliente.', 'media')
  b.field('clientes.uf', undefined, 'Ajuda a localizar o cliente.', 'media')
  b.field('clientes.limiteCredito', undefined, 'O valor que você quer analisar.', 'alta')
  const amount = parseAmount(text)
  if (amount !== null) {
    const below = /\b(abaixo|menor|menos|inferior|ate)\b/.test(text)
    b.filter(
      'clientes.limiteCredito',
      below ? 'lt' : 'gt',
      amount,
      `"${below ? 'Abaixo' : 'Acima'} de ${formatCurrency(amount)}" = limite ${below ? 'menor' : 'maior'} que esse valor.`,
      'alta',
    )
  }
  b.sort('clientes.limiteCredito', 'desc', undefined, 'Maiores limites primeiro.', 'media')
  const amountText = amount !== null ? ` acima de ${formatCurrency(amount).replace(',00', '')}` : ''
  return proposal(
    b,
    `Clientes com limite de crédito${amountText}`,
    `Montei a lista de clientes com o limite de crédito${amountText}.`,
  )
}

/** Roteiro 5 (genérico): "vendas/faturamento/pedidos por <dimensão>". */
const salesByDimension: Scenario = ({ text, view }) => {
  if (!/\b(vend\w*|faturamento|valor|pedidos?)\b/.test(text)) return null
  const dims = findDimensionsAfterPor(text)
  if (dims.length === 0) return null
  const { b, period, labels } = salesBy(view, text, dims, { defaultPeriod: undefined })
  const label = labels.join(' e ')
  return proposal(
    b,
    `Vendas por ${label}${period ? ` — ${PERIOD_LABELS[period]}` : ''}`,
    `Montei o total vendido por ${label}, sem pedidos cancelados.`,
  )
}

/** Pedidos cancelados (usado como sugestão em recusas). */
const cancelledOrders: Scenario = ({ text, view }) => {
  if (!/\bpedidos?\b/.test(text) || !/\bcancelad\w*/.test(text)) return null
  if (/\b(sem|tira|exclu\w*|remov\w*)\b/.test(text)) return null
  const b = new ProposalBuilder(view)
  const period = findPeriod(text)
  b.source('pedidos', 'Os pedidos são a base do relatório.')
  b.field('pedidos.numero', undefined, 'Para identificar cada pedido.', 'alta')
  b.field('pedidos.data', undefined, 'Data do pedido.', 'alta')
  b.field('clientes.nome', undefined, 'Cliente do pedido.', 'alta')
  b.filter('pedidos.situacao', 'eq', 'Cancelado', 'Você pediu os pedidos cancelados.', 'alta')
  if (period)
    b.filter('pedidos.data', 'period', period, periodReason(period, 'a data do pedido'), 'media')
  b.sort('pedidos.data', 'desc', undefined, 'Mais recentes primeiro.', 'alta')
  return proposal(
    b,
    `Pedidos cancelados${period ? ` — ${PERIOD_LABELS[period]}` : ''}`,
    'Montei a lista de pedidos cancelados para você conferir.',
  )
}

const SCENARIOS: Scenario[] = [
  creditLimit,
  openOrders,
  cancelledOrders,
  topProducts,
  salesBySeller,
  salesByDimension,
]

// ---------------------------------------------------------------------------
// Ambiguidade e não entendimento
// ---------------------------------------------------------------------------

function ambiguity(text: string): AgentResponse | null {
  if (/\b(vend\w*|faturamento|receita)\b/.test(text) || /\brelatorio\b/.test(text)) {
    return {
      kind: 'question',
      message:
        'Posso montar esse relatório de algumas formas. Como você quer ver as vendas? (Vou considerar o último trimestre; dá para mudar depois.)',
      options: [
        { label: 'Por produto', prompt: 'vendas por produto no último trimestre' },
        { label: 'Por vendedor', prompt: 'vendas por vendedor no último trimestre' },
        { label: 'Por cliente', prompt: 'vendas por cliente no último trimestre' },
      ],
    }
  }
  if (/\bpedidos?\b/.test(text)) {
    return {
      kind: 'question',
      message: 'Que tipo de relatório de pedidos você precisa?',
      options: [
        {
          label: 'Em aberto por cliente',
          prompt: 'pedidos em aberto por cliente com entrega este mês',
        },
        { label: 'Por situação', prompt: 'pedidos por situação nos últimos 6 meses' },
        { label: 'Cancelados', prompt: 'pedidos cancelados no último trimestre' },
      ],
    }
  }
  return null
}

function notUnderstood(): AgentResponse {
  return {
    kind: 'not_understood',
    message:
      'Não consegui entender o que você precisa. Tente descrever o relatório dizendo o que quer ver, como agrupar e de qual período. Alguns exemplos:',
    options: EXAMPLE_PROMPTS.map((p) => ({ label: p, prompt: p })),
  }
}

// ---------------------------------------------------------------------------
// Refinamento da proposta atual
// ---------------------------------------------------------------------------

const REFINE_VERBS =
  /\b(agrup\w*|separ\w*|quebr\w*|tir\w*|inclu\w*|adicion\w*|acrescent\w*|coloc\w*|orden\w*|classific\w*|so|somente|apenas|limit\w*|sem|remov\w*|exclu\w*|troc\w*|tambem|mostr\w*|exib\w*|escond\w*|ignor\w*|desconsider\w*|mud\w*|top)\b/

function isAggregated(d: QueryDraft): boolean {
  return d.groups.some((g) => !g.locked) || d.fields.some((f) => f.aggregation && !f.locked)
}

function markChanged<T extends Block>(b: T, reason: string, confidence: Confidence = 'alta'): T {
  return { ...b, origin: 'ai', status: 'pending', reason, confidence }
}

function refine(text: string, view: SchemaView, current: QueryDraft): AgentResponse | null {
  if (!REFINE_VERBS.test(text)) return null
  const b = new ProposalBuilder(view, current)
  const notes: string[] = []
  let touched = false

  // 1) Cancelados
  if (
    /\bcancelad\w*/.test(text) &&
    /\b(tir\w*|sem|remov\w*|exclu\w*|ignor\w*|desconsider\w*|menos)\b/.test(text)
  ) {
    touched = true
    const situacao = b.draft.filters.find((f) => f.fieldId === 'pedidos.situacao')
    if (situacao && situacao.operator === 'eq' && situacao.value !== 'Cancelado') {
      notes.push(
        `A proposta já mostra só pedidos com situação "${String(situacao.value)}", então os cancelados já estão de fora. Não mudei nada.`,
      )
    } else if (situacao) {
      b.draft.filters = b.draft.filters.map((f) =>
        f.id === situacao.id
          ? markChanged(
              { ...f, operator: 'neq', value: 'Cancelado' },
              'Você pediu para tirar os cancelados.',
            )
          : f,
      )
      notes.push('Troquei o filtro de situação para excluir os cancelados.')
    } else {
      b.filter(
        'pedidos.situacao',
        'neq',
        'Cancelado',
        'Você pediu para tirar os cancelados.',
        'alta',
      )
      notes.push('Adicionei um filtro para tirar os pedidos cancelados.')
    }
  }

  // 2) Só uma situação
  const onlyStatus = text.match(
    /\b(so|somente|apenas) (os |pedidos )?(em aberto|abertos?|faturados?|cancelados?)\b/,
  )
  if (onlyStatus) {
    touched = true
    const raw = onlyStatus[3]
    const value = raw.startsWith('fat')
      ? 'Faturado'
      : raw.startsWith('canc')
        ? 'Cancelado'
        : 'Aberto'
    const existing = b.draft.filters.find((f) => f.fieldId === 'pedidos.situacao')
    if (existing) {
      b.draft.filters = b.draft.filters.map((f) =>
        f.id === existing.id
          ? markChanged({ ...f, operator: 'eq', value }, `Você pediu só pedidos "${value}".`)
          : f,
      )
    } else {
      b.filter('pedidos.situacao', 'eq', value, `Você pediu só pedidos "${value}".`, 'alta')
    }
    notes.push(`Agora o relatório considera só pedidos com situação "${value}".`)
  }

  // 3) Agrupar por
  const groupMatch = text.match(/\b(?:agrup\w*|separ\w*|quebr\w*|abr\w*)\b(?: tambem)? por (.+)$/)
  const removeGroup =
    /\b(sem agrupar|nao agrupar|tir\w* o agrupamento|remov\w* o agrupamento)\b/.test(text)
  if (groupMatch && !removeGroup) {
    for (const dim of findDimensions(groupMatch[1])) {
      const fieldId = view.pick(dim)
      if (!fieldId || b.draft.groups.some((g) => g.fieldId === fieldId)) continue
      touched = true
      b.group(fieldId, `Você pediu para agrupar por ${fieldLabel(fieldId).toLowerCase()}.`, 'alta')
      notes.push(`Adicionei o agrupamento por ${fieldLabel(fieldId)}.`)
      if (!b.draft.fields.some((f) => f.aggregation) && view.canUse('itens.valorTotal')) {
        b.field(
          'itens.valorTotal',
          'sum',
          'Relatórios agrupados precisam de um total; usei o valor vendido.',
          'baixa',
        )
        notes.push('Como o relatório passou a ser agrupado, incluí a soma do valor total.')
      }
    }
  }
  if (removeGroup) {
    const dims = findDimensions(text)
    const ids = dims.map((d) => view.pick(d)).filter((x): x is FieldId => Boolean(x))
    const before = b.draft.groups.length
    b.draft.groups = b.draft.groups.filter((g) => ids.length > 0 && !ids.includes(g.fieldId))
    if (b.draft.groups.length !== before) {
      touched = true
      notes.push('Removi o agrupamento.')
    }
  }

  // 4) Ordenação
  const sortMatch = text.match(/\b(?:orden\w*|classific\w*)\b(?: (?:pelo|pela|por|o|a))* (.+)$/)
  if (sortMatch) {
    const syn = findFieldSynonym(sortMatch[1])
    const fieldId = syn ? view.pick(syn) : null
    if (fieldId) {
      touched = true
      const asc = /\b(menor|crescente|asc\w*|a-z|antig\w*)\b/.test(text)
      const measure = b.draft.fields.find((f) => f.fieldId === fieldId && f.aggregation)
      const agg = isAggregated(b.draft) ? measure?.aggregation : undefined
      b.draft.sorts = []
      b.sort(
        fieldId,
        asc ? 'asc' : 'desc',
        agg,
        `Você pediu para ordenar por ${fieldLabel(fieldId).toLowerCase()}.`,
        'alta',
      )
      notes.push(
        `Ordenei por ${aggregatedLabel(fieldId, agg).toLowerCase()} (${asc ? 'menor → maior' : 'maior → menor'}).`,
      )
    }
  }

  // 5) Limite
  const limit = parseLimit(text)
  if (limit && limit !== b.draft.limit) {
    touched = true
    b.limit(limit)
    notes.push(`Limitei às ${limit} primeiras linhas.`)
  } else if (/\b(sem limite|todas as linhas|todos os registros)\b/.test(text) && b.draft.limit) {
    touched = true
    b.limit(null)
    notes.push('Removi o limite de linhas.')
  }

  // 6) Período
  const period = findPeriod(text)
  if (period) {
    const existing = b.draft.filters.find((f) => f.operator === 'period' && !f.locked)
    if (existing && existing.value !== period) {
      touched = true
      b.draft.filters = b.draft.filters.map((f) =>
        f.id === existing.id
          ? markChanged(
              { ...f, value: period },
              periodReason(period, fieldLabel(f.fieldId).toLowerCase()),
              'media',
            )
          : f,
      )
      notes.push(`Mudei o período para ${periodDescription(period)}.`)
    } else if (!existing) {
      touched = true
      const target: FieldId = /\b(entrega|prazo|vencimento)\b/.test(text)
        ? 'itens.dataLimite'
        : 'pedidos.data'
      b.filter(
        target,
        'period',
        period,
        periodReason(period, fieldLabel(target).toLowerCase()),
        'media',
      )
      notes.push(`Filtrei pelo período: ${periodDescription(period)}.`)
    }
  }

  // 7) Incluir campo
  const addMatch = text.match(
    /\b(?:inclu\w*|adicion\w*|acrescent\w*|coloc\w*|mostr\w*|exib\w*)\b(?: tambem)?(?: (?:a|o|as|os|um|uma))?(?: (?:coluna|campo))?(?: (?:de|do|da))? (.+)$/,
  )
  if (addMatch && !groupMatch) {
    const syn = findFieldSynonym(addMatch[1])
    const fieldId = syn ? view.pick(syn) : null
    if (
      fieldId &&
      !b.draft.fields.some((f) => f.fieldId === fieldId) &&
      !b.draft.groups.some((g) => g.fieldId === fieldId)
    ) {
      touched = true
      const def = view.canUse(fieldId) ? fieldId : null
      const additive = [
        'itens.saldo',
        'itens.valorTotal',
        'itens.quantidade',
        'historico.valor',
      ].includes(fieldId)
      const reason = `Você pediu para incluir ${fieldLabel(fieldId).toLowerCase()}.`
      if (isAggregated(b.draft) && !additive) {
        b.group(fieldId, `${reason} Em relatório agrupado, o campo entra no agrupamento.`, 'media')
      } else {
        b.field(fieldId, isAggregated(b.draft) && additive ? 'sum' : undefined, reason, 'alta')
      }
      notes.push(
        def
          ? `Incluí ${fieldLabel(fieldId)}.`
          : `${fieldLabel(fieldId)} é restrito para a sua função — o bloco ficou bloqueado.`,
      )
    }
  }

  // 8) Remover campo
  const removeMatch = text.match(
    /\b(?:tir\w*|remov\w*|escond\w*|sem)\b(?: (?:a|o|as|os))?(?: (?:coluna|campo))?(?: (?:de|do|da))? (.+)$/,
  )
  if (removeMatch && !/\bcancelad\w*/.test(text) && !removeGroup) {
    const syn = findFieldSynonym(removeMatch[1])
    const ids = syn ? syn.fieldIds : []
    const before = b.draft.fields.length + b.draft.groups.length + b.draft.sorts.length
    b.draft.fields = b.draft.fields.filter((f) => !ids.includes(f.fieldId))
    b.draft.groups = b.draft.groups.filter((g) => !ids.includes(g.fieldId))
    b.draft.sorts = b.draft.sorts.filter((s) => !ids.includes(s.fieldId))
    if (before !== b.draft.fields.length + b.draft.groups.length + b.draft.sorts.length) {
      touched = true
      notes.push(`Removi ${fieldLabel(ids[0])}.`)
    }
  }

  if (!touched) return null
  const changed = !isDiffEmpty(diffDrafts(current, b.draft))
  return {
    kind: 'proposal',
    mode: 'refine',
    message: changed
      ? `${notes.join(' ')} O que mudou está destacado na proposta.`
      : notes.join(' '),
    draft: b.draft,
    suggestedName: '',
    blocked: b.blocked,
  }
}

// ---------------------------------------------------------------------------
// Ponto de entrada
// ---------------------------------------------------------------------------

export function interpret(request: AgentRequest): AgentResponse {
  const text = normalizeText(request.prompt)
  const view = new SchemaView(request.schema)
  if (!text) return notUnderstood()

  const danger = detectDanger(text, request.currentDraft !== null)
  if (danger) return refusal(danger)

  if (request.currentDraft) {
    const refined = refine(text, view, request.currentDraft)
    if (refined) return refined
  }

  for (const scenario of SCENARIOS) {
    const response = scenario({ text, view })
    if (response) return response
  }

  return ambiguity(text) ?? notUnderstood()
}

/** Sugestões de exemplo para o estado vazio da conversa. */
export function examplePrompts(): AgentOption[] {
  return EXAMPLE_PROMPTS.map((p) => ({ label: p, prompt: p }))
}

export function sourcesOf(draft: QueryDraft): SourceId[] {
  return [
    ...new Set([
      ...draft.sources.map((s) => s.sourceId),
      ...draft.fields.map((f) => sourceOfField(f.fieldId)),
    ]),
  ]
}
