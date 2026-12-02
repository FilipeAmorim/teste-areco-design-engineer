import { Pencil } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'

/**
 * Título do relatório que mostra que é editável: lápis no hover/foco, cursor de texto e
 * sublinhado tracejado. Clique ou Enter edita; Enter salva no rascunho; Esc cancela.
 */
export function EditableTitle({
  value,
  placeholder = 'Relatório sem nome',
  onSave,
}: {
  value: string
  placeholder?: string
  onSave: (name: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])

  const start = () => {
    setText(value)
    setEditing(true)
  }

  const finish = (save: boolean) => {
    setEditing(false)
    const next = text.trim()
    if (save && next && next !== value) onSave(next)
    // devolve o foco ao título para quem usa teclado
    requestAnimationFrame(() => buttonRef.current?.focus())
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      finish(true)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      finish(false)
    }
  }

  if (editing) {
    return (
      <>
        <label htmlFor="report-name" className="sr-only">
          Nome do relatório
        </label>
        <input
          ref={inputRef}
          id="report-name"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => finish(true)}
          aria-describedby="report-name-hint"
          className="min-w-0 flex-1 animate-fade-only rounded-md border border-primary bg-surface px-2 py-1 text-lg font-semibold text-text"
        />
        <span id="report-name-hint" className="sr-only">
          Enter salva, Esc cancela.
        </span>
      </>
    )
  }

  return (
    <h1 className="min-w-0 flex-1">
      <button
        ref={buttonRef}
        type="button"
        onClick={start}
        aria-label={`Nome do relatório: ${value || placeholder}. Editar`}
        className="group inline-flex max-w-full cursor-text items-center gap-2 rounded-md px-2 py-1 text-left text-lg font-semibold tracking-tight text-text hover:bg-surface-muted focus-visible:bg-surface-muted"
      >
        <span
          className={
            value
              ? 'truncate underline decoration-border-strong decoration-dashed underline-offset-4 group-hover:decoration-primary'
              : 'truncate text-muted'
          }
        >
          {value || placeholder}
        </span>
        <Pencil
          aria-hidden
          className="size-4 shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        />
      </button>
    </h1>
  )
}
