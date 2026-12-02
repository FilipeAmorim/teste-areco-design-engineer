import { ArrowRight, CornerDownLeft, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { examplePrompts } from '../../agent/scenarios'
import type { AgentOption } from '../../agent/types'
import { AiMark, Badge, Button, cx } from '../../design-system'
import type { ChatMessage } from '../../state/builder'
import { useBuilder } from './builderContext'

/** Lista de opções clicáveis (exemplos, perguntas do agente, sugestões após recusa). */
function OptionList({
  options,
  onPick,
  disabled,
}: {
  options: AgentOption[]
  onPick: (prompt: string) => void
  disabled: boolean
}) {
  return (
    <ol className="mt-2 flex flex-col overflow-hidden rounded-md border border-border bg-surface">
      {options.map((o, i) => (
        <li key={o.prompt} className="border-b border-border last:border-0">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onPick(o.prompt)}
            className="group flex w-full items-start gap-2.5 px-3 py-2 text-left text-sm text-text transition-colors hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span aria-hidden className="mt-px w-4 shrink-0 font-mono text-xs text-muted">
              {i + 1}
            </span>
            <span className="flex-1">{o.label}</span>
            <ArrowRight
              aria-hidden
              className="mt-0.5 size-3.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
            />
          </button>
        </li>
      ))}
    </ol>
  )
}

const KIND_TAG: Partial<
  Record<NonNullable<ChatMessage['kind']>, { text: string; className: string }>
> = {
  refusal: { text: 'Recusado', className: 'bg-warning text-inverse' },
  error: { text: 'Falha', className: 'bg-danger text-inverse' },
  question: { text: 'Pergunta', className: 'bg-info text-inverse' },
}

function Message({
  message,
  onPick,
  disabled,
}: {
  message: ChatMessage
  onPick: (prompt: string) => void
  disabled: boolean
}) {
  if (message.role === 'user') {
    return (
      <article className="ml-8 animate-fade-in rounded-md border border-border bg-surface-muted px-3 py-2">
        <p className="text-2xs font-semibold tracking-wider text-muted uppercase">Você</p>
        <p className="mt-0.5 text-sm text-text">
          <span className="sr-only">disse: </span>
          {message.text}
        </p>
      </article>
    )
  }
  const tag = message.kind ? KIND_TAG[message.kind] : undefined
  const stripe =
    message.kind === 'error'
      ? 'before:bg-danger'
      : message.kind === 'refusal'
        ? 'before:bg-warning'
        : 'before:bg-ai'
  return (
    <article
      className={cx(
        'relative animate-fade-in pl-3.5',
        "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:rounded-full before:content-['']",
        stripe,
      )}
    >
      <p className="flex items-center gap-2 text-2xs font-semibold tracking-wider text-muted uppercase">
        <AiMark label={null} />
        Assistente
        {tag && (
          <span className={cx('rounded-sm px-1.5 py-px tracking-wide', tag.className)}>
            {tag.text}
          </span>
        )}
      </p>
      <p className="mt-1 text-sm text-text">
        <span className="sr-only">
          {message.kind === 'error'
            ? 'Erro do assistente: '
            : message.kind === 'refusal'
              ? 'O assistente recusou: '
              : 'Assistente: '}
        </span>
        {message.text}
      </p>
      {message.options && message.options.length > 0 && (
        <OptionList options={message.options} onPick={onPick} disabled={disabled} />
      )}
      {message.retryPrompt && (
        <Button
          className="mt-2"
          size="sm"
          icon={<RotateCcw />}
          disabled={disabled}
          onClick={() => onPick(message.retryPrompt as string)}
        >
          Tentar novamente
        </Button>
      )}
    </article>
  )
}

export function ChatPanel() {
  const { state, send } = useBuilder()
  const [text, setText] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const thinking = state.status === 'thinking'

  useEffect(() => {
    const el = listRef.current
    if (!el) return
    if (typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    else el.scrollTop = el.scrollHeight
  }, [state.messages.length, thinking])

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!text.trim() || thinking) return
    void send(text)
    setText('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  const pick = (prompt: string) => void send(prompt)

  return (
    <section aria-labelledby="chat-title" className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 id="chat-title" className="text-sm font-semibold tracking-tight text-text">
          Conversa
        </h2>
        <Badge>Assistente simulado</Badge>
      </div>

      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-label="Mensagens da conversa"
        aria-busy={thinking}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4"
      >
        {state.messages.length === 0 && (
          <div className="flex flex-col gap-1">
            <p className="text-sm text-text">
              Descreva o relatório com suas palavras. A proposta aparece em blocos ao lado: você
              revisa cada um, confere a prévia e decide se salva.
            </p>
            <p className="mt-3 text-2xs font-semibold tracking-wider text-muted uppercase">
              Comece por um exemplo
            </p>
            <OptionList options={examplePrompts()} onPick={pick} disabled={thinking} />
          </div>
        )}
        {state.messages.map((m) => (
          <Message key={m.id} message={m} onPick={pick} disabled={thinking} />
        ))}
        {thinking && (
          <div
            className={cx(
              'relative animate-fade-in pl-3.5',
              "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:rounded-full before:bg-ai before:content-['']",
            )}
          >
            <p className="flex items-center gap-2 text-2xs font-semibold tracking-wider text-muted uppercase">
              <AiMark label={null} />
              Assistente
            </p>
            <div className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-ai-border bg-ai-soft px-3 py-2.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  aria-hidden
                  className="size-1.5 animate-typing rounded-full bg-ai"
                  style={{ animationDelay: `${i * 160}ms` }}
                />
              ))}
            </div>
            <p role="status" aria-live="polite" className="sr-only">
              O assistente está montando a proposta
            </p>
          </div>
        )}
      </div>

      <form onSubmit={submit} className="border-t border-border bg-surface-muted p-3">
        <label htmlFor="prompt" className="sr-only">
          Descreva o relatório
        </label>
        <div className="rounded-md border border-border-strong bg-surface transition-colors focus-within:border-primary">
          <textarea
            id="prompt"
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Descreva o relatório. Ex.: pedidos em aberto por cliente com entrega este mês"
            className="block min-h-14 w-full resize-none bg-transparent px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none"
            aria-describedby="prompt-hint"
          />
          <div className="flex items-center justify-between gap-2 border-t border-border px-2 py-1.5">
            <p id="prompt-hint" className="flex items-center gap-1 text-2xs text-muted">
              <CornerDownLeft aria-hidden className="size-3" />
              Enter envia · Shift+Enter quebra linha
            </p>
            <Button
              type="submit"
              size="sm"
              variant="primary"
              disabled={!text.trim() || thinking}
              aria-label="Enviar pedido ao assistente"
            >
              Enviar
            </Button>
          </div>
        </div>
        <p className="mt-2 text-2xs text-muted">
          O assistente vê só os nomes dos campos que você pode acessar (nunca os dados) e não salva
          nem publica nada.
        </p>
      </form>
    </section>
  )
}
