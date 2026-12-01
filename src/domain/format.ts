import { formatDate } from './dates'
import type { CellValue, FieldType } from './types'

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export function formatCurrency(value: number): string {
  // Intl usa espaço não separável; normalizamos para facilitar leitura e testes.
  return currency.format(value).replace(/ /g, ' ')
}

export function formatNumber(value: number): string {
  return number.format(value)
}

export function formatPercent(value: number): string {
  return `${number.format(value)}%`
}

export function formatValue(type: FieldType, value: CellValue | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'number') {
    if (type === 'currency') return formatCurrency(value)
    if (type === 'percent') return formatPercent(value)
    return formatNumber(value)
  }
  if (type === 'date') return formatDate(value)
  return value
}

/** Remove acentos e normaliza para comparação (usado pelo agente e pela busca). */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}
