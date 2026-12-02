/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// O Vitest roda a partir da raiz do projeto.
const tokens = readFileSync(`${process.cwd()}/src/design-system/tokens.css`, 'utf8')

/** Extrai o corpo de um bloco CSS a partir da posição do seletor (contando chaves). */
function blockAfter(css: string, start: number): string {
  const open = css.indexOf('{', start)
  let depth = 0
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++
    if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i)
  }
  return ''
}

describe('tokens de movimento', () => {
  it('define durações e curva padrão', () => {
    expect(tokens).toMatch(/--duration-fast:\s*120ms/)
    expect(tokens).toMatch(/--duration-base:\s*180ms/)
    expect(tokens).toMatch(/--duration-slow:\s*240ms/)
    expect(tokens).toMatch(/--ease-standard:\s*cubic-bezier\(0\.2, 0, 0, 1\)/)
  })

  it('com prefers-reduced-motion, zera as durações e as animações', () => {
    const start = tokens.indexOf('@media (prefers-reduced-motion: reduce)')
    expect(start).toBeGreaterThan(-1)
    const block = blockAfter(tokens, start)
    expect(block).toMatch(/--duration-fast:\s*0ms/)
    expect(block).toMatch(/--duration-base:\s*0ms/)
    expect(block).toMatch(/--duration-slow:\s*0ms/)
    expect(block).toMatch(/animation-duration:\s*0\.01ms !important/)
    expect(block).toMatch(/transition-duration:\s*0\.01ms !important/)
  })

  it('nenhuma animação de entrada ou saída passa de 400 ms', () => {
    const durations = [...tokens.matchAll(/--duration-\w+:\s*(\d+)ms/g)].map((m) => Number(m[1]))
    expect(Math.max(...durations)).toBeLessThanOrEqual(400)
  })

  it('animações de entrada não seguram o elemento depois de terminar (evita texto embaçado)', () => {
    const entries = [...tokens.matchAll(/--animate-([\w-]+):([^;]+);/g)]
    expect(entries.length).toBeGreaterThan(10)
    for (const [, name, value] of entries) {
      if (/(-out|-out-up)$/.test(name) || /infinite/.test(value)) continue
      expect(value, `--animate-${name}`).not.toMatch(/\b(both|forwards)\b/)
    }
  })
})
