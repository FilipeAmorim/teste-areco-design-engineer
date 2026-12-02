import { CheckCircle2, HelpCircle, Lock, PenLine } from 'lucide-react'
import { AiMark, cx, Tooltip } from '../../design-system'
import type { Block } from '../../domain/types'
import type { ReviewCounts } from './useReviewCounts'

/** Leva o foco ao bloco (e rola até ele). */
function focusBlock(block: Block | undefined) {
  if (!block) return
  const item = document.getElementById(`bloco-${block.id}`)
  if (!item) return
  item.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  // Foco na ação que resolve a pendência (Aceitar; num bloqueado, Solicitar acesso).
  const target =
    item.querySelector<HTMLElement>('button[aria-label^="Aceitar"]') ??
    [...item.querySelectorAll<HTMLElement>('button')].find((b) =>
      b.textContent?.includes('Solicitar acesso'),
    ) ??
    item.querySelector<HTMLElement>('button') ??
    item
  target.focus({ preventScroll: true })
}

function Legend() {
  return (
    <ul aria-label="Legenda" className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      <li className="flex items-center gap-1.5">
        <AiMark label={null} /> Sugerido pela IA (a revisar)
      </li>
      <li className="flex items-center gap-1.5">
        <PenLine aria-hidden className="size-3.5" /> Definido por pessoas
      </li>
      <li className="flex items-center gap-1.5">
        <Lock aria-hidden className="size-3.5" /> Bloqueado (sem acesso)
      </li>
    </ul>
  )
}

const HELP =
  'Aceite (✓), edite (lápis) ou remova (✕) cada bloco sugerido. Passe o mouse no ícone ⓘ de um bloco para ver por que a IA o sugeriu. Pontos de baixa confiança precisam ser confirmados antes de salvar.'

/**
 * Barra compacta e fixa no topo da proposta: "3 de 9 revisados · 1 precisa de atenção".
 * Substitui os banners longos; a explicação fica num ícone de ajuda.
 */
export function ReviewProgress({
  counts,
  expandedHelp,
}: {
  counts: ReviewCounts
  /** Ajuda expandida (só na primeira proposta da sessão). */
  expandedHelp: boolean
}) {
  const { total, reviewed, attention, locked } = counts
  const done = total > 0 && reviewed === total && attention.length === 0
  const percent = total ? Math.round((reviewed / total) * 100) : 0

  return (
    <div className="sticky top-0 z-10 -mx-4 -mt-4 border-b border-border bg-surface/95 px-4 py-2.5 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p
            className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted"
            aria-live="polite"
          >
            {done ? (
              <span className="inline-flex items-center gap-1 font-semibold text-success">
                <CheckCircle2 aria-hidden className="size-3.5" />
                Tudo revisado
              </span>
            ) : (
              <span>
                <strong className="font-semibold text-text">
                  {reviewed} de {total}
                </strong>{' '}
                revisados
              </span>
            )}
            {attention.length > 0 && (
              <>
                <span aria-hidden>·</span>
                <button
                  type="button"
                  onClick={() => focusBlock(attention[0])}
                  className="font-semibold text-warning underline decoration-dotted underline-offset-2 hover:decoration-solid"
                >
                  {attention.length} {attention.length === 1 ? 'precisa' : 'precisam'} de atenção
                </button>
              </>
            )}
            {locked.length > 0 && (
              <>
                <span aria-hidden>·</span>
                <button
                  type="button"
                  onClick={() => focusBlock(locked[0])}
                  className="font-semibold text-locked underline decoration-dotted underline-offset-2 hover:decoration-solid"
                >
                  {locked.length} {locked.length === 1 ? 'bloqueado' : 'bloqueados'}
                </button>
              </>
            )}
          </p>
          <div
            role="progressbar"
            aria-label="Progresso da revisão"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={reviewed}
            className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-sunken"
          >
            <div
              className={cx(
                'h-full origin-left rounded-full transition-[width,background-color] duration-(--duration-slow) ease-standard',
                done ? 'bg-success' : 'bg-ai',
              )}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
        <Tooltip
          side="bottom"
          content={
            <span className="flex flex-col gap-2">
              <span>{HELP}</span>
              <Legend />
            </span>
          }
        >
          <button
            type="button"
            aria-label="Como revisar a proposta"
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-text"
          >
            <HelpCircle aria-hidden className="size-4" />
          </button>
        </Tooltip>
      </div>
      {expandedHelp && (
        <div className="mt-2 flex animate-fade-in flex-col gap-1.5 rounded-sm border-l-[3px] border-ai bg-ai-soft px-3 py-2 text-xs text-text">
          <p>{HELP}</p>
          <div className="text-muted">
            <Legend />
          </div>
        </div>
      )}
    </div>
  )
}
