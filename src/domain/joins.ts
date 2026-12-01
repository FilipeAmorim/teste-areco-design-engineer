import { SCHEMA, sourceLabel, sourceOfField } from './schema'
import type { Block, QueryDraft, Relationship, Schema, SourceId } from './types'

/** Erro de consulta com mensagem já pronta para a pessoa ler. */
export class QueryError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'QueryError'
  }
}

export interface JoinStep {
  source: SourceId
  /** Relação usada para chegar nesta fonte a partir de uma já incluída. */
  via: Relationship
}

export interface JoinPlan {
  root: SourceId
  steps: JoinStep[]
  /** Todas as fontes envolvidas, incluindo intermediárias. */
  sources: SourceId[]
}

/**
 * Ordem de preferência para a fonte "base" da consulta: a mais detalhada primeiro.
 * A partir dela, as demais são alcançadas apenas por relações N:1, evitando duplicar linhas.
 */
const ROOT_PRIORITY: SourceId[] = [
  'itens',
  'historico',
  'pedidos',
  'clientes',
  'produtos',
  'vendedores',
]

export function activeBlocks<T extends Block>(blocks: T[]): T[] {
  return blocks.filter((b) => !b.locked)
}

/** Fontes necessárias para o rascunho (declaradas + as dos campos usados). */
export function requiredSources(draft: QueryDraft): SourceId[] {
  const set = new Set<SourceId>(activeBlocks(draft.sources).map((s) => s.sourceId))
  for (const b of [
    ...activeBlocks(draft.fields),
    ...activeBlocks(draft.filters),
    ...activeBlocks(draft.groups),
    ...activeBlocks(draft.sorts),
  ]) {
    set.add(sourceOfField(b.fieldId))
  }
  return ROOT_PRIORITY.filter((s) => set.has(s))
}

/** Busca em largura seguindo relações N:1 a partir da raiz. */
function reachable(root: SourceId, schema: Schema): Map<SourceId, Relationship[]> {
  const paths = new Map<SourceId, Relationship[]>([[root, []]])
  const queue: SourceId[] = [root]
  while (queue.length) {
    const current = queue.shift() as SourceId
    for (const rel of schema.relationships) {
      if (rel.from !== current || paths.has(rel.to)) continue
      paths.set(rel.to, [...(paths.get(current) ?? []), rel])
      queue.push(rel.to)
    }
  }
  return paths
}

export function planJoins(draft: QueryDraft, schema: Schema = SCHEMA): JoinPlan {
  const needed = requiredSources(draft)
  if (needed.length === 0) {
    throw new QueryError('Escolha ao menos uma fonte ou um campo para ver a prévia.')
  }
  // Primeiro tenta uma das fontes pedidas como base; se nenhuma alcança as demais, tenta uma
  // fonte intermediária (ex.: Itens para ligar Pedidos e Produtos).
  const candidates = [...needed, ...ROOT_PRIORITY.filter((s) => !needed.includes(s))]
  for (const root of candidates) {
    const paths = reachable(root, schema)
    if (!needed.every((s) => paths.has(s))) continue
    const steps: JoinStep[] = []
    const included = new Set<SourceId>([root])
    for (const target of needed) {
      for (const rel of paths.get(target) ?? []) {
        if (included.has(rel.to)) continue
        included.add(rel.to)
        steps.push({ source: rel.to, via: rel })
      }
    }
    return { root, steps, sources: [root, ...steps.map((s) => s.source)] }
  }
  const names = needed.map(sourceLabel)
  throw new QueryError(
    `Não há como combinar ${names.join(' e ')} na mesma consulta sem duplicar valores. ` +
      'Remova uma das fontes ou crie relatórios separados.',
  )
}
