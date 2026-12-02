import { useEffect, useState } from 'react'

/** Sem `matchMedia` (testes) ou com movimento reduzido, não há animação de saída. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Mantém um elemento montado enquanto ele anima a saída.
 * - `mounted`: renderizar ou não
 * - `closing`: aplicar a animação de saída
 */
export function usePresence(open: boolean, exitMs: number) {
  const [lingering, setLingering] = useState(false)
  const [prevOpen, setPrevOpen] = useState(open)

  // Ajuste durante o render quando `open` muda (padrão recomendado pelo React).
  if (open !== prevOpen) {
    setPrevOpen(open)
    setLingering(!open && !prefersReducedMotion())
  }

  useEffect(() => {
    if (!lingering) return
    const timer = setTimeout(() => setLingering(false), exitMs)
    return () => clearTimeout(timer)
  }, [lingering, exitMs])

  return { mounted: open || lingering, closing: !open && lingering }
}
