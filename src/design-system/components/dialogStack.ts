/**
 * Pilha de diálogos abertos, observável.
 * - O Dialog usa para saber se é o do topo (só ele responde a Esc e prende o foco).
 * - O ToastProvider usa para não cobrir diálogos com notificações.
 */
const stack: string[] = []
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function pushDialog(id: string) {
  stack.push(id)
  emit()
}

export function removeDialog(id: string) {
  const index = stack.lastIndexOf(id)
  if (index === -1) return
  stack.splice(index, 1)
  emit()
}

export function isTopDialog(id: string): boolean {
  return stack[stack.length - 1] === id
}

export function hasOpenDialog(): boolean {
  return stack.length > 0
}

export function subscribeDialogs(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
