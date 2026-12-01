import {
  AlertTriangle,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { examplePrompts } from '../../agent/scenarios'
import { Badge, Button, cx, SkeletonLines, Textarea } from '../../design-system'
import type { ChatMessage } from '../../state/builder'
import { useBuilder } from './builderContext'

function AgentAvatar({ tone = 'ai' }: { tone?: 'ai' | 'danger' | 'warning' }) {
  return (
    <span
      aria-hidden
      className={cx(
        'flex size-7 shrink-0 items-center justify-center rounded-full border [&_svg]:size-3.5',
        tone === 'ai' && 'border-ai-border bg-ai-soft text-ai',
        tone === 'danger' && 'border-danger-border bg-danger-soft text-danger',
        tone === 'warning' && 'border-warning-border bg-warning-soft text-warning',
      )}
    >
      {tone === 'danger' ? <AlertTriangle /> : tone === 'warning' ? <ShieldAlert /> : <Sparkles />}
    </span>
  )
}

function Message({
  message,
  onOption,
  onRetry,
  disabled,
}: {
  message: ChatMessage
  onOption: (prompt: string) => void
  onRetry: (prompt: string) => void
  disabled: boolean
}) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-lg rounded-br-sm bg-primary px-3 py-2 text-sm text-inverse">
          <span className="sr-only">Você disse: </span>
          {message.text}
        </p>
      </div>
    )
  }
  const tone = message.kind === 'error' ? 'danger' : message.kind === 'refusal' ? 'warning' : 'ai'
  return (
    <div className="flex items-start gap-2">
      <AgentAvatar tone={tone} />
      <div
        className={cx(
          'max-w-[90%] min-w-0 rounded-lg rounded-tl-sm border px-3 py-2 text-sm text-text',
          tone === 'ai' && 'border-ai-border bg-surface',
          tone === 'danger' && 'border-danger-border bg-danger-soft',
          tone === 'warning' && 'border-warning-border bg-warning-soft',
        )}
      >
        <span className="sr-only">
          {message.kind === 'error'
            ? 'Erro do assistente: '
            : message.kind === 'refusal'
              ? 'O assistente recusou: '
              : 'Assistente: '}
        </span>
        <p>{message.text}</p>
        {message.options && message.options.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {message.options.map((o) => (
              <Button
                key={o.prompt}
                size="sm"
                wrap
                disabled={disabled}
                onClick={() => onOption(o.prompt)}
              >
                {o.label}
              </Button>
            ))}
          </div>
        )}
        {message.retryPrompt && (
          <Button
            className="mt-2"
            size="sm"
            icon={<RotateCcw />}
            disabled={disabled}
            onClick={() => onRetry(message.retryPrompt as string)}
          >
            Tentar novamente
          </Button>
        )}
      </div>
    </div>
  )
}

export function ChatPanel() {
  const { state, send } = useBuilder()
  const [text, setText] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const thinking = state.status === 'thinking'

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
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

  return (
    <section aria-labelledby="chat-title" className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 id="chat-title" className="flex items-center gap-2 text-sm font-semibold text-text">
          <MessageSquareText aria-hidden className="size-4 text-muted" />
          Conversa
        </h2>
        <Badge tone="ai" icon={<Sparkles />}>
          Assistente simulado
        </Badge>
      </div>

      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-label="Mensagens da conversa"
        aria-busy={thinking}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"
      >
        {state.messages.length === 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-2">
              <AgentAvatar />
              <div className="rounded-lg rounded-tl-sm border border-ai-border bg-surface px-3 py-2 text-sm text-text">
                <p>
                  Descreva o relatório que você precisa, com suas palavras. Eu proponho a consulta
                  em blocos — você revisa cada um, vê a prévia e decide se salva.
                </p>
              </div>
            </div>
            <p className="text-xs font-medium text-muted">Experimente um exemplo:</p>
            <div className="flex flex-col gap-1.5">
              {examplePrompts().map((ex) => (
                <button
                  key={ex.prompt}
                  type="button"
                  onClick={() => void send(ex.prompt)}
                  disabled={thinking}
                  className="rounded-md border border-border bg-surface px-3 py-2 text-left text-sm text-text hover:border-ai-border hover:bg-ai-soft"
                >
                  “{ex.label}”
                </button>
              ))}
            </div>
          </div>
        )}
        {state.messages.map((m) => (
          <Message
            key={m.id}
            message={m}
            onOption={(p) => void send(p)}
            onRetry={(p) => void send(p)}
            disabled={thinking}
          />
        ))}
        {thinking && (
          <div className="flex items-start gap-2">
            <AgentAvatar />
            <div className="w-3/4 rounded-lg rounded-tl-sm border border-ai-border bg-surface px-3 py-3">
              <span className="sr-only">O assistente está analisando o pedido…</span>
              <SkeletonLines lines={3} />
            </div>
          </div>
        )}
      </div>

      <form onSubmit={submit} className="border-t border-border p-3">
        <label htmlFor="prompt" className="mb-1.5 block text-sm font-medium text-text">
          Descreva o relatório
        </label>
        <div className="flex items-end gap-2">
          <Textarea
            id="prompt"
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Ex.: pedidos em aberto por cliente com entrega este mês"
            className="min-h-16"
            aria-describedby="prompt-hint"
          />
          <Button
            type="submit"
            variant="ai"
            icon={<Send />}
            disabled={!text.trim() || thinking}
            aria-label="Enviar pedido ao assistente"
          >
            <span className="hidden xl:inline">Enviar</span>
          </Button>
        </div>
        <p id="prompt-hint" className="mt-1.5 text-xs text-muted">
          Enter envia, Shift+Enter quebra linha. O assistente vê só os nomes dos campos que você
          pode acessar — nunca os dados — e não salva nem publica nada.
        </p>
      </form>
    </section>
  )
}
