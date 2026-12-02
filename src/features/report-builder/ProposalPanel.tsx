import { CheckCheck, Layers, Lock, PenLine, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AiMark, Banner, Button, EmptyState, Select, Skeleton } from '../../design-system'
import {
  allBlocks,
  isDraftEmpty,
  lockedBlocks,
  lowConfidencePending,
  pendingAiBlocks,
} from '../../domain/draft'
import type { Block, BlockKind, QueryDraft } from '../../domain/types'
import { useApp } from '../../state/store'
import { BlockChip } from './BlockChip'
import { BlockEditorDialog } from './BlockEditorDialog'
import { useBuilder } from './builderContext'

const SECTIONS: {
  kind: BlockKind
  key: keyof Omit<QueryDraft, 'limit'>
  title: string
  hint: string
  empty: string
}[] = [
  {
    kind: 'source',
    key: 'sources',
    title: 'Fontes',
    hint: 'De onde vêm os dados',
    empty: 'Nenhuma fonte',
  },
  {
    kind: 'field',
    key: 'fields',
    title: 'Campos',
    hint: 'Colunas do relatório',
    empty: 'Nenhum campo',
  },
  {
    kind: 'filter',
    key: 'filters',
    title: 'Filtros',
    hint: 'Quais registros entram',
    empty: 'Sem filtros: todos os registros entram',
  },
  {
    kind: 'group',
    key: 'groups',
    title: 'Agrupar por',
    hint: 'Uma linha por…',
    empty: 'Sem agrupamento: uma linha por registro',
  },
  {
    kind: 'sort',
    key: 'sorts',
    title: 'Ordenar por',
    hint: 'Ordem das linhas',
    empty: 'Sem ordenação definida',
  },
]

const LIMIT_OPTIONS = [
  { value: '', label: 'Sem limite' },
  { value: '10', label: '10 linhas' },
  { value: '20', label: '20 linhas' },
  { value: '50', label: '50 linhas' },
  { value: '100', label: '100 linhas' },
]

interface EditorState {
  mode: 'add' | 'edit'
  kind: BlockKind
  block: Block | null
}

export function ProposalPanel() {
  const { user } = useApp()
  const builder = useBuilder()
  const { draft, diff, status } = builder.state
  const [editor, setEditor] = useState<EditorState | null>(null)
  const busy = status === 'thinking'

  // Blocos que acabaram de aparecer entram um a um (40 ms entre eles, no máximo ~500 ms).
  // Em refinamentos, só os novos animam; os alterados ganham o brilho de destaque.
  const ids = allBlocks(draft).map((b) => b.id)
  const idsKey = ids.join('|')
  const [entering, setEntering] = useState({
    key: '',
    seen: new Set<string>(),
    order: new Map<string, number>(),
  })
  if (entering.key !== idsKey) {
    const order = new Map<string, number>()
    for (const id of ids) if (!entering.seen.has(id)) order.set(id, order.size)
    setEntering({ key: idsKey, seen: new Set(ids), order })
  }
  const enterDelay = (id: string) => {
    const i = entering.order.get(id)
    return i === undefined ? null : Math.min(i * 40, 460)
  }

  // "Aceitar sugestões de alta confiança": os blocos confirmam em sequência rápida.
  const [bulk, setBulk] = useState<Map<string, number> | null>(null)
  useEffect(() => {
    if (!bulk) return
    const timer = setTimeout(() => setBulk(null), 800)
    return () => clearTimeout(timer)
  }, [bulk])
  const acceptHighConfidence = () => {
    const targets = pendingAiBlocks(draft).filter((b) => b.confidence !== 'baixa')
    setBulk(new Map(targets.map((b, i) => [b.id, Math.min(i * 30, 300)])))
    builder.acceptHighConfidence()
  }

  const pending = pendingAiBlocks(draft)
  const low = lowConfidencePending(draft)
  const locked = lockedBlocks(draft)
  const highlightOf = (id: string) =>
    diff?.added.includes(id) ? 'added' : diff?.changed.includes(id) ? 'changed' : null

  // Blocos removidos no último refinamento saem do lugar com fade e colapso de altura.
  const removedIn = (kind: BlockKind) => (diff?.removed ?? []).filter((b) => b.kind === kind)

  const limitValue = draft.limit ? String(draft.limit) : ''
  const limitOptions = LIMIT_OPTIONS.some((o) => o.value === limitValue)
    ? LIMIT_OPTIONS
    : [...LIMIT_OPTIONS, { value: limitValue, label: `${limitValue} linhas` }]

  return (
    <section
      aria-labelledby="proposal-title"
      aria-busy={busy}
      className="flex h-full min-h-0 flex-col"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 id="proposal-title" className="flex items-center gap-2 text-sm font-semibold text-text">
          <Layers aria-hidden className="size-4 text-muted" />
          Proposta
        </h2>
        {pending.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            icon={<CheckCheck />}
            onClick={acceptHighConfidence}
            disabled={busy || pending.length === low.length}
          >
            Aceitar sugestões de alta confiança
          </Button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <ul aria-label="Legenda" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <li className="flex items-center gap-1">
            <AiMark label={null} /> Sugerido pela IA (a revisar)
          </li>
          <li className="flex items-center gap-1">
            <PenLine aria-hidden className="size-3.5 text-primary" /> Definido por pessoas
          </li>
          <li className="flex items-center gap-1">
            <Lock aria-hidden className="size-3.5 text-locked" /> Bloqueado (sem acesso)
          </li>
        </ul>

        {busy && (
          <Banner tone="ai" role="status">
            O assistente está trabalhando. A proposta fica travada até a resposta chegar.
          </Banner>
        )}
        {pending.length > 0 && (
          <Banner
            tone="ai"
            title={`${pending.length} ${pending.length === 1 ? 'sugestão aguarda' : 'sugestões aguardam'} sua revisão`}
          >
            Aceite, edite ou remova cada bloco. Passe o mouse no ícone ⓘ para ver por que a IA
            sugeriu.
          </Banner>
        )}
        {low.length > 0 && (
          <Banner
            tone="warning"
            title={`${low.length} ${low.length === 1 ? 'ponto' : 'pontos'} de baixa confiança`}
          >
            A IA não tem certeza nesses blocos (marcados com “Revisar”). Você vai precisar
            confirmá-los antes de salvar.
          </Banner>
        )}
        {locked.length > 0 && (
          <Banner
            tone="locked"
            title={`${locked.length} ${locked.length === 1 ? 'bloco bloqueado' : 'blocos bloqueados'}`}
          >
            Usam campos aos quais você não tem acesso. Não entram na prévia nem podem ser salvos:
            remova-os ou solicite acesso.
          </Banner>
        )}

        {isDraftEmpty(draft) && busy ? (
          <div className="flex flex-col gap-2" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isDraftEmpty(draft) ? (
          <EmptyState
            icon={<Layers />}
            title="Nenhuma proposta ainda"
            description="Descreva o relatório na conversa ou monte os blocos você mesmo, sem IA."
            action={
              <Button
                size="sm"
                icon={<Plus />}
                onClick={() => setEditor({ mode: 'add', kind: 'field', block: null })}
              >
                Adicionar campo manualmente
              </Button>
            }
          />
        ) : (
          SECTIONS.map((section) => {
            const blocks = draft[section.key] as Block[]
            return (
              <div key={section.kind} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                    {section.title}{' '}
                    <span className="font-normal normal-case">· {section.hint}</span>
                  </h3>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Plus />}
                    disabled={busy}
                    onClick={() => setEditor({ mode: 'add', kind: section.kind, block: null })}
                    aria-label={`Adicionar em ${section.title}`}
                  >
                    Adicionar
                  </Button>
                </div>
                {blocks.length === 0 && !removedIn(section.kind).length ? (
                  <p className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted">
                    {section.empty}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {blocks.map((b) => {
                      const delay = enterDelay(b.id)
                      return (
                        <li
                          key={b.id}
                          id={`bloco-${b.id}`}
                          className={delay !== null ? 'animate-chip-in' : undefined}
                          style={delay ? { animationDelay: `${delay}ms` } : undefined}
                        >
                          <BlockChip
                            block={b}
                            highlight={highlightOf(b.id)}
                            delayMs={bulk?.get(b.id)}
                            disabled={busy}
                            onAccept={() => builder.acceptBlock(b.id)}
                            onEdit={() => setEditor({ mode: 'edit', kind: b.kind, block: b })}
                            onRemove={() => builder.removeBlock(b.id)}
                            onRequestAccess={() => builder.requestAccess(b)}
                          />
                        </li>
                      )
                    })}
                    {removedIn(section.kind).map((b) => (
                      <li
                        key={`removido-${b.id}`}
                        aria-hidden
                        inert
                        className="grid animate-collapse-out"
                      >
                        <div className="min-h-0 overflow-hidden">
                          <BlockChip block={b} highlight="removed" />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {section.kind === 'sort' && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="limit" className="text-xs font-medium text-muted">
                      Limite de linhas
                    </label>
                    <Select
                      id="limit"
                      value={limitValue}
                      disabled={busy}
                      onChange={(v) => builder.setLimit(v ? Number(v) : null)}
                      options={limitOptions}
                      className="h-8 w-36"
                    />
                    {diff?.limitChanged && (
                      <span className="rounded-sm bg-warning px-1.5 text-[11px] font-semibold text-inverse">
                        Alterado
                      </span>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}

        {diff && diff.removed.length > 0 && (
          <div className="flex flex-col gap-2 rounded-md border border-dashed border-border p-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-muted uppercase">
                Removido no último ajuste
              </h3>
              <Button size="sm" variant="ghost" onClick={builder.clearDiff}>
                Ocultar destaques
              </Button>
            </div>
            <ul className="flex flex-col gap-1.5">
              {diff.removed.map((b) => (
                <li key={b.id}>
                  <BlockChip block={b} highlight="removed" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <BlockEditorDialog
        open={editor !== null}
        mode={editor?.mode ?? 'add'}
        kind={editor?.kind ?? 'field'}
        block={editor?.block}
        user={user}
        onClose={() => setEditor(null)}
        onSave={(block) => {
          builder.saveBlock(block, editor?.mode ?? 'add')
          setEditor(null)
        }}
      />
    </section>
  )
}
