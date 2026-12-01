import type { FieldId, PeriodPreset } from '../domain/types'

/**
 * Vocabulário de negócio → esquema. Todo texto é comparado já normalizado
 * (minúsculo e sem acento).
 */

export interface Dimension {
  pattern: RegExp
  /** Campos em ordem de preferência; o primeiro visível para a pessoa é usado. */
  fieldIds: FieldId[]
}

/** Ordem importa: termos mais específicos primeiro. */
export const DIMENSIONS: Dimension[] = [
  { pattern: /\bgrupos? de produtos?\b/, fieldIds: ['produtos.grupo'] },
  { pattern: /\btipos? de receita\b|\breceitas?\b/, fieldIds: ['historico.tipoReceita'] },
  { pattern: /\b(uf|ufs|estados?)\b/, fieldIds: ['clientes.uf'] },
  { pattern: /\bcidades?\b/, fieldIds: ['clientes.cidade'] },
  { pattern: /\bsegmentos?\b/, fieldIds: ['clientes.segmento'] },
  { pattern: /\bregi(ao|oes)\b/, fieldIds: ['vendedores.regiao'] },
  { pattern: /\b(empresas?|filial|filiais)\b/, fieldIds: ['pedidos.empresa'] },
  { pattern: /\b(situacao|situacoes|status)\b/, fieldIds: ['pedidos.situacao'] },
  { pattern: /\bvendedor(a|es|as)?\b/, fieldIds: ['vendedores.nome', 'pedidos.vendedorNome'] },
  { pattern: /\bclientes?\b/, fieldIds: ['clientes.nome'] },
  { pattern: /\bprodutos?\b|\bitens\b/, fieldIds: ['produtos.descricao'] },
  { pattern: /\bgrupos?\b/, fieldIds: ['produtos.grupo'] },
]

/** Sinônimos para incluir/remover colunas. */
export const FIELD_SYNONYMS: Dimension[] = [
  { pattern: /\blimite( de credito)?\b/, fieldIds: ['clientes.limiteCredito'] },
  { pattern: /\b(documento|cnpj|cpf)\b/, fieldIds: ['clientes.documento'] },
  { pattern: /\bcomiss(ao|oes)\b/, fieldIds: ['vendedores.comissao'] },
  { pattern: /\bsaldos?\b/, fieldIds: ['itens.saldo'] },
  { pattern: /\b(data limite|entregas?|prazos?)\b/, fieldIds: ['itens.dataLimite'] },
  { pattern: /\bprecos?\b/, fieldIds: ['itens.precoUnitario'] },
  { pattern: /\b(quantidades?|qtd|unidades vendidas)\b/, fieldIds: ['itens.quantidade'] },
  { pattern: /\b(valor|valores|faturamento|total)\b/, fieldIds: ['itens.valorTotal'] },
  { pattern: /\b(data do pedido|data de emissao|emissao|data)\b/, fieldIds: ['pedidos.data'] },
  { pattern: /\b(numero do pedido|numero|numeros)\b/, fieldIds: ['pedidos.numero'] },
  { pattern: /\bunidades?\b/, fieldIds: ['produtos.unidade'] },
  ...DIMENSIONS,
]

export const PERIODS: [RegExp, PeriodPreset][] = [
  [/\b(este|esse|neste|nesse|deste|desse|no) mes\b|\bmes atual\b/, 'mes_atual'],
  [/\b(mes passado|mes anterior|ultimo mes)\b/, 'mes_anterior'],
  [/\b(ultimo trimestre|ultimos (3|tres) meses|trimestre)\b/, 'ultimo_trimestre'],
  [/\bultimos 30 dias\b/, 'ultimos_30_dias'],
  [/\b(ultimos (6|seis) meses|semestre)\b/, 'ultimos_6_meses'],
  [/\bproximos 30 dias\b/, 'proximos_30_dias'],
]

export function findPeriod(text: string): PeriodPreset | null {
  for (const [pattern, preset] of PERIODS) if (pattern.test(text)) return preset
  return null
}

/** Dimensões citadas depois de "por" (ex.: "por cliente e UF"). */
export function findDimensionsAfterPor(text: string): Dimension[] {
  const match = text.match(/\bpor\s+(.+)$/)
  if (!match) return []
  return findDimensions(match[1])
}

export function findDimensions(text: string): Dimension[] {
  const found: { dim: Dimension; index: number }[] = []
  let rest = text
  for (const dim of DIMENSIONS) {
    const m = rest.match(dim.pattern)
    if (!m || m.index === undefined) continue
    found.push({ dim, index: m.index })
    // Evita que "grupo de produto" também conte como "produto".
    rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice(m.index + m[0].length)
  }
  return found.sort((a, b) => a.index - b.index).map((f) => f.dim)
}

export function findFieldSynonym(text: string): Dimension | null {
  for (const syn of FIELD_SYNONYMS) if (syn.pattern.test(text)) return syn
  return null
}

/** "50 mil", "50.000", "50k" → 50000 */
export function parseAmount(text: string): number | null {
  const m = text.match(/(\d+(?:[.,]\d+)*)\s*(mil|k)?\b/)
  if (!m) return null
  const raw = m[1].replace(/\./g, '').replace(',', '.')
  const value = Number(raw)
  if (!Number.isFinite(value)) return null
  return m[2] ? value * 1000 : value
}

export function parseLimit(text: string): number | null {
  const m = text.match(
    /\b(?:top|primeiros|primeiras|limita(?:r)? a|so os|apenas os|os)\s*(\d{1,3})\b/,
  )
  return m ? Number(m[1]) : null
}

export const EXAMPLE_PROMPTS = [
  'Pedidos em aberto por cliente com entrega este mês',
  'Top 10 produtos mais vendidos no último trimestre',
  'Vendas por vendedor com comissão',
  'Clientes com limite de crédito acima de 50 mil',
]
