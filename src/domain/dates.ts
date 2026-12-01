import type { PeriodPreset } from './types'

/** Data fixa de referência: toda a prévia é calculada a partir dela, para ser estável. */
export const REFERENCE_DATE = '2026-12-01'

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function toDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`)
}

function toIso(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function addDays(iso: string, days: number): string {
  const d = toDate(iso)
  d.setUTCDate(d.getUTCDate() + days)
  return toIso(d)
}

function startOfMonth(iso: string, monthOffset = 0): string {
  const d = toDate(iso)
  return toIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + monthOffset, 1)))
}

function endOfMonth(iso: string, monthOffset = 0): string {
  const d = toDate(iso)
  return toIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + monthOffset + 1, 0)))
}

/** Intervalo fechado [início, fim] em ISO (aaaa-mm-dd) para um período relativo. */
export function periodRange(preset: PeriodPreset, ref: string = REFERENCE_DATE): [string, string] {
  switch (preset) {
    case 'mes_atual':
      return [startOfMonth(ref), endOfMonth(ref)]
    case 'mes_anterior':
      return [startOfMonth(ref, -1), endOfMonth(ref, -1)]
    case 'ultimo_trimestre':
      return [startOfMonth(ref, -3), endOfMonth(ref, -1)]
    case 'ultimos_30_dias':
      return [addDays(ref, -30), ref]
    case 'ultimos_6_meses':
      return [startOfMonth(ref, -6), ref]
    case 'proximos_30_dias':
      return [ref, addDays(ref, 30)]
  }
}

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  mes_atual: 'este mês',
  mes_anterior: 'mês anterior',
  ultimo_trimestre: 'último trimestre',
  ultimos_30_dias: 'últimos 30 dias',
  ultimos_6_meses: 'últimos 6 meses',
  proximos_30_dias: 'próximos 30 dias',
}

export const PERIOD_PRESETS = Object.keys(PERIOD_LABELS) as PeriodPreset[]

export function isPeriodPreset(value: unknown): value is PeriodPreset {
  return typeof value === 'string' && value in PERIOD_LABELS
}

/** Ex.: "este mês (dez/2026)". */
export function periodDescription(preset: PeriodPreset, ref: string = REFERENCE_DATE): string {
  const [start, end] = periodRange(preset, ref)
  return `${PERIOD_LABELS[preset]} (${formatShortRange(start, end)})`
}

function formatShortRange(start: string, end: string): string {
  const s = toDate(start)
  const e = toDate(end)
  const sm = `${MONTHS[s.getUTCMonth()]}/${s.getUTCFullYear()}`
  const em = `${MONTHS[e.getUTCMonth()]}/${e.getUTCFullYear()}`
  if (start.slice(8) === '01' && end === endOfMonth(end)) {
    return sm === em ? sm : `${sm}–${em}`
  }
  return `${formatDate(start)} a ${formatDate(end)}`
}

/** aaaa-mm-dd → dd/mm/aaaa */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
