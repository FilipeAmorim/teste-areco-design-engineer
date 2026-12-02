import { addDays, REFERENCE_DATE } from '../domain/dates'
import {
  emptyDraft,
  fieldBlock,
  filterBlock,
  groupBlock,
  sortBlock,
  sourceBlock,
} from '../domain/draft'
import type { Dataset, Row } from '../domain/runQuery'
import {
  EMPRESAS,
  GRUPOS_PRODUTO,
  REGIOES,
  SEGMENTOS,
  TIPOS_RECEITA,
  UFS,
  UNIDADES,
} from '../domain/schema'
import type { AuditEvent, QueryDraft, Report, SavedQuery, SourceId } from '../domain/types'
import { createRandom } from './random'

/**
 * Dados 100% fictícios da "Distribuidora Horizonte Ltda.", gerados com semente fixa.
 * Nenhum nome, documento ou valor corresponde a empresas ou pessoas reais.
 */

const rnd = createRandom(20261201)

// ---------------------------------------------------------------------------
// Cadastros
// ---------------------------------------------------------------------------

const CLIENT_PREFIXES = [
  'Mercado',
  'Comercial',
  'Distribuidora',
  'Armazém',
  'Atacado',
  'Empório',
  'Supermercado',
  'Casa',
]
const CLIENT_NAMES = [
  'Aurora',
  'Vale Verde',
  'Boa Safra',
  'Ponte Alta',
  'Três Rios',
  'Serra Azul',
  'Bom Jardim',
  'Pedra Branca',
  'Campo Novo',
  'Lagoa Clara',
  'Sol Nascente',
  'Água Doce',
  'Monte Belo',
  'Rio Manso',
  'Estrela Guia',
  'Bela Vista',
  'Recanto',
  'Primavera',
  'Horizonte Sul',
  'Cerrado Vivo',
]
const CITIES: [string, string][] = [
  ['Campinas', 'SP'],
  ['Ribeirão Preto', 'SP'],
  ['Uberlândia', 'MG'],
  ['Juiz de Fora', 'MG'],
  ['Londrina', 'PR'],
  ['Maringá', 'PR'],
  ['Caxias do Sul', 'RS'],
  ['Pelotas', 'RS'],
  ['Joinville', 'SC'],
  ['Blumenau', 'SC'],
  ['Niterói', 'RJ'],
  ['Anápolis', 'GO'],
  ['Feira de Santana', 'BA'],
]

const clientes: Row[] = Array.from({ length: 40 }, (_, i) => {
  const [cidade, uf] = rnd.pick(CITIES)
  return {
    codigo: 1001 + i,
    nome: `${CLIENT_PREFIXES[i % CLIENT_PREFIXES.length]} ${CLIENT_NAMES[i % CLIENT_NAMES.length]}${i >= 20 ? ' II' : ''}`,
    cidade,
    uf: UFS.includes(uf) ? uf : 'SP',
    segmento: rnd.pick(SEGMENTOS),
    limiteCredito: rnd.int(10, 150) * 1000,
    documento: '**.***.***/0001-**',
  }
})

const PRODUCTS_BY_GROUP: Record<string, string[]> = {
  Embalagens: [
    'Caixa de papelão 30x20',
    'Caixa de papelão 50x40',
    'Fita adesiva 48mm',
    'Filme stretch 50cm',
    'Saco plástico 40L',
    'Envelope bolha A4',
    'Etiqueta térmica 100x50',
    'Pallet de madeira',
    'Cantoneira de papelão',
    'Saco kraft 5kg',
    'Bobina de papel 60cm',
    'Lacre plástico numerado',
  ],
  Limpeza: [
    'Detergente neutro 5L',
    'Desinfetante lavanda 2L',
    'Pano multiuso rolo',
    'Luva nitrílica M',
    'Álcool 70% 1L',
    'Saco de lixo 100L',
    'Esponja dupla face',
    'Papel toalha interfolha',
    'Sabonete líquido 5L',
    'Rodo 60cm',
    'Balde 12L',
    'Limpa-vidros 500ml',
  ],
  Escritório: [
    'Papel sulfite A4',
    'Caneta esferográfica azul',
    'Grampeador médio',
    'Pasta suspensa',
    'Bloco adesivo 76x76',
    'Clipes nº 2',
    'Toner genérico T-100',
    'Envelope pardo A4',
    'Marcador de texto',
    'Caderno espiral 96 fls',
    'Calculadora de mesa',
    'Arquivo morto',
  ],
  Ferramentas: [
    'Chave de fenda 1/4',
    'Alicate universal 8"',
    'Trena 5m',
    'Furadeira 650W',
    'Jogo de brocas 10pç',
    'Martelo unha 27mm',
    'Estilete largo',
    'Nível de alumínio 40cm',
    'Serra manual',
    'Parafuso 4x40 cx',
    'Abraçadeira nylon',
    'Lixa d’água 220',
  ],
  Alimentos: [
    'Café torrado 500g',
    'Açúcar refinado 1kg',
    'Biscoito água e sal',
    'Achocolatado 400g',
    'Chá mate 25 sachês',
    'Copo descartável 200ml',
    'Mexedor de café',
    'Adoçante 100ml',
    'Leite em pó 400g',
    'Água mineral 500ml',
    'Suco concentrado 1L',
    'Barra de cereal',
  ],
}

const produtos: Row[] = GRUPOS_PRODUTO.flatMap((grupo, g) =>
  PRODUCTS_BY_GROUP[grupo].map((descricao, i) => ({
    codigo: `PRD-${String(g * 100 + i + 1).padStart(4, '0')}`,
    descricao,
    grupo,
    unidade: rnd.pick(UNIDADES),
  })),
)

const VENDEDORES = [
  'Bruno Tavares',
  'Camila Rocha',
  'Diego Martins',
  'Elisa Prado',
  'Fábio Nunes',
  'Gabriela Lins',
  'Heitor Campos',
  'Isabela Moura',
]

const vendedores: Row[] = VENDEDORES.map((nome, i) => ({
  codigo: 11 + i,
  nome,
  regiao: REGIOES[i % REGIOES.length],
  comissao: [2.5, 3, 3.5, 4, 2, 3, 4.5, 2.5][i],
}))

// ---------------------------------------------------------------------------
// Movimento: pedidos, itens e histórico financeiro (últimos 6 meses)
// ---------------------------------------------------------------------------

const prices = new Map(produtos.map((p) => [p.codigo, rnd.int(3, 480) + rnd.int(0, 99) / 100]))

const pedidos: Row[] = []
const itens: Row[] = []
const historico: Row[] = []

for (let i = 0; i < 300; i++) {
  const daysAgo = rnd.int(0, 182)
  const data = addDays(REFERENCE_DATE, -daysAgo)
  const recent = daysAgo < 45
  const situacao = rnd.weighted<string>(
    recent
      ? [
          ['Aberto', 70],
          ['Faturado', 22],
          ['Cancelado', 8],
        ]
      : [
          ['Aberto', 12],
          ['Faturado', 80],
          ['Cancelado', 8],
        ],
  )
  const vendedor = rnd.pick(vendedores)
  const numero = 50001 + i
  pedidos.push({
    numero,
    data,
    situacao,
    empresa: rnd.weighted([
      [EMPRESAS[0], 65],
      [EMPRESAS[1], 35],
    ]),
    vendedorNome: vendedor.nome,
    clienteCodigo: rnd.pick(clientes).codigo,
    vendedorCodigo: vendedor.codigo,
  })

  const itemCount = rnd.int(1, 5)
  let orderTotal = 0
  for (let j = 0; j < itemCount; j++) {
    const produto = rnd.pick(produtos)
    const quantidade = rnd.int(1, 60)
    const precoUnitario = prices.get(produto.codigo) as number
    const valorTotal = Math.round(quantidade * precoUnitario * 100) / 100
    orderTotal += valorTotal
    const saldo =
      situacao === 'Aberto' ? (rnd.next() < 0.7 ? quantidade : rnd.int(1, quantidade)) : 0
    itens.push({
      id: itens.length + 1,
      pedidoNumero: numero,
      produtoCodigo: produto.codigo,
      quantidade,
      saldo,
      precoUnitario,
      valorTotal,
      dataLimite: addDays(data, rnd.int(7, 70)),
    })
  }

  if (situacao === 'Faturado') {
    historico.push({
      id: historico.length + 1,
      pedidoNumero: numero,
      tipoReceita: rnd.weighted([
        [TIPOS_RECEITA[0], 25],
        [TIPOS_RECEITA[1], 35],
        [TIPOS_RECEITA[2], 40],
      ]),
      valor: Math.round(orderTotal * 100) / 100,
      data: addDays(data, rnd.int(1, 20)),
    })
  }
}

export const DATASET: Dataset = { pedidos, itens, clientes, produtos, vendedores, historico }

export const DATASET_COUNTS = Object.fromEntries(
  (Object.keys(DATASET) as SourceId[]).map((k) => [k, DATASET[k].length]),
) as Record<SourceId, number>

// ---------------------------------------------------------------------------
// Consultas e relatórios pré-existentes
// ---------------------------------------------------------------------------

function draft(build: (d: QueryDraft) => void): QueryDraft {
  const d = emptyDraft()
  build(d)
  return d
}

interface QuerySeed {
  id: string
  name: string
  ownerId: string
  createdAt: string
  draft: QueryDraft
  createdWithAi?: boolean
  extraVersions?: { createdAt: string; authorId: string; summary: string; changes: string[] }[]
}

const QUERY_SEEDS: QuerySeed[] = [
  {
    id: 'q-carteira',
    name: 'Carteira de pedidos em aberto',
    ownerId: 'julia',
    createdAt: '2026-06-10T14:00:00.000Z',
    draft: draft((d) => {
      d.sources.push(sourceBlock('pedidos'), sourceBlock('itens'), sourceBlock('clientes'))
      d.fields.push(
        fieldBlock('pedidos.numero'),
        fieldBlock('pedidos.data'),
        fieldBlock('clientes.nome'),
        fieldBlock('itens.saldo'),
        fieldBlock('itens.valorTotal'),
        fieldBlock('itens.dataLimite'),
      )
      d.filters.push(filterBlock('pedidos.situacao', 'eq', 'Aberto'))
      d.sorts.push(sortBlock('itens.dataLimite', 'asc'))
    }),
    extraVersions: [
      {
        createdAt: '2026-08-22T10:30:00.000Z',
        authorId: 'carlos',
        summary: 'Inclui data limite de entrega',
        changes: ['Adicionado: Data limite de entrega', 'Adicionado: ordenação por data limite'],
      },
    ],
  },
  {
    id: 'q-entregas',
    name: 'Programação de entregas',
    ownerId: 'julia',
    createdAt: '2026-06-12T09:00:00.000Z',
    draft: draft((d) => {
      d.sources.push(sourceBlock('itens'), sourceBlock('produtos'), sourceBlock('pedidos'))
      d.fields.push(
        fieldBlock('produtos.descricao'),
        fieldBlock('itens.dataLimite'),
        fieldBlock('itens.saldo'),
      )
      d.filters.push(
        filterBlock('pedidos.situacao', 'eq', 'Aberto'),
        filterBlock('itens.dataLimite', 'period', 'proximos_30_dias'),
      )
      d.sorts.push(sortBlock('itens.dataLimite', 'asc'))
    }),
  },
  {
    id: 'q-abc',
    name: 'Curva ABC de itens de vendas',
    ownerId: 'julia',
    createdAt: '2026-06-15T16:20:00.000Z',
    draft: draft((d) => {
      d.sources.push(sourceBlock('itens'), sourceBlock('produtos'), sourceBlock('pedidos'))
      d.fields.push(fieldBlock('itens.valorTotal', 'sum'), fieldBlock('itens.quantidade', 'sum'))
      d.groups.push(groupBlock('pedidos.empresa'), groupBlock('produtos.descricao'))
      d.filters.push(filterBlock('pedidos.situacao', 'neq', 'Cancelado'))
      d.sorts.push(sortBlock('itens.valorTotal', 'desc', 'sum'))
    }),
  },
  {
    id: 'q-operador',
    name: 'Pedidos por operador',
    ownerId: 'julia',
    createdAt: '2026-06-18T11:00:00.000Z',
    draft: draft((d) => {
      d.sources.push(sourceBlock('pedidos'))
      d.fields.push(fieldBlock('pedidos.numero', 'count'))
      d.groups.push(groupBlock('pedidos.vendedorNome'))
      d.sorts.push(sortBlock('pedidos.numero', 'desc', 'count'))
    }),
  },
  {
    id: 'q-fat-mensal',
    name: 'Faturamento do período',
    ownerId: 'carlos',
    createdAt: '2026-07-01T08:45:00.000Z',
    draft: draft((d) => {
      d.sources.push(sourceBlock('itens'), sourceBlock('pedidos'))
      d.fields.push(fieldBlock('itens.valorTotal', 'sum'), fieldBlock('pedidos.numero', 'count'))
      d.groups.push(groupBlock('pedidos.empresa'))
      d.filters.push(
        filterBlock('pedidos.situacao', 'eq', 'Faturado'),
        filterBlock('pedidos.data', 'period', 'mes_anterior'),
      )
    }),
  },
  {
    id: 'q-receitas',
    name: 'Receitas por tipo',
    ownerId: 'julia',
    createdAt: '2026-07-05T13:10:00.000Z',
    draft: draft((d) => {
      d.sources.push(sourceBlock('historico'))
      d.fields.push(fieldBlock('historico.valor', 'sum'))
      d.groups.push(groupBlock('historico.tipoReceita'))
      d.sorts.push(sortBlock('historico.valor', 'desc', 'sum'))
    }),
  },
  {
    id: 'q-clientes-uf',
    name: 'Clientes por UF',
    ownerId: 'carlos',
    createdAt: '2026-07-20T15:00:00.000Z',
    draft: draft((d) => {
      d.sources.push(sourceBlock('clientes'))
      d.fields.push(fieldBlock('clientes.codigo', 'count'))
      d.groups.push(groupBlock('clientes.uf'))
      d.sorts.push(sortBlock('clientes.codigo', 'desc', 'count'))
    }),
  },
  {
    id: 'q-credito',
    name: 'Clientes e limite de crédito',
    ownerId: 'carlos',
    createdAt: '2026-08-02T10:00:00.000Z',
    draft: draft((d) => {
      d.sources.push(sourceBlock('clientes'))
      d.fields.push(
        fieldBlock('clientes.nome'),
        fieldBlock('clientes.uf'),
        fieldBlock('clientes.limiteCredito'),
      )
      d.sorts.push(sortBlock('clientes.limiteCredito', 'desc'))
    }),
  },
  {
    id: 'q-cancelados',
    name: 'Pedidos cancelados',
    ownerId: 'julia',
    createdAt: '2026-08-10T09:30:00.000Z',
    draft: draft((d) => {
      d.sources.push(sourceBlock('pedidos'), sourceBlock('clientes'))
      d.fields.push(
        fieldBlock('pedidos.numero'),
        fieldBlock('pedidos.data'),
        fieldBlock('clientes.nome'),
      )
      d.filters.push(
        filterBlock('pedidos.situacao', 'eq', 'Cancelado'),
        filterBlock('pedidos.data', 'period', 'ultimo_trimestre'),
      )
    }),
  },
  {
    id: 'q-regiao',
    name: 'Vendas por região',
    ownerId: 'carlos',
    createdAt: '2026-09-14T17:00:00.000Z',
    draft: draft((d) => {
      d.sources.push(sourceBlock('itens'), sourceBlock('pedidos'), sourceBlock('vendedores'))
      d.fields.push(fieldBlock('itens.valorTotal', 'sum'))
      d.groups.push(groupBlock('vendedores.regiao'))
      d.sorts.push(sortBlock('itens.valorTotal', 'desc', 'sum'))
    }),
  },
  {
    id: 'q-ana-teste',
    name: 'Meus pedidos em aberto',
    ownerId: 'ana',
    createdAt: '2026-11-20T14:12:00.000Z',
    createdWithAi: true,
    draft: draft((d) => {
      d.sources.push(sourceBlock('pedidos'), sourceBlock('clientes'))
      d.fields.push(
        fieldBlock('pedidos.numero'),
        fieldBlock('clientes.nome'),
        fieldBlock('pedidos.data'),
      )
      d.filters.push(filterBlock('pedidos.situacao', 'eq', 'Aberto'))
      d.sorts.push(sortBlock('pedidos.data', 'desc'))
    }),
  },
]

export const INITIAL_QUERIES: SavedQuery[] = QUERY_SEEDS.map((seed) => {
  const versions = [
    {
      id: `${seed.id}-v1`,
      number: 1,
      createdAt: seed.createdAt,
      authorId: seed.ownerId,
      summary: 'Versão inicial',
      changes: ['Consulta criada'],
      createdWithAi: seed.createdWithAi ?? false,
      reviewedBy: seed.createdWithAi ? seed.ownerId : undefined,
      draft: seed.draft,
    },
    ...(seed.extraVersions ?? []).map((v, i) => ({
      id: `${seed.id}-v${i + 2}`,
      number: i + 2,
      createdAt: v.createdAt,
      authorId: v.authorId,
      summary: v.summary,
      changes: v.changes,
      createdWithAi: false,
      draft: seed.draft,
    })),
  ]
  return { id: seed.id, name: seed.name, ownerId: seed.ownerId, versions }
})

interface ReportSeed {
  id: string
  name: string
  module: string
  queryId: string
  ownerId: string
  description: string
  publishedTo?: string[]
  createdWithAi?: boolean
  updatedAt: string
}

const REPORT_SEEDS: ReportSeed[] = [
  {
    id: 'r-carteira',
    name: 'Carteira de Pedidos',
    module: 'Vendas',
    queryId: 'q-carteira',
    ownerId: 'julia',
    description: 'Pedidos em aberto com saldo a entregar.',
    publishedTo: ['Comercial', 'Logística'],
    updatedAt: '2026-08-22T10:30:00.000Z',
  },
  {
    id: 'r-carteira-saldos',
    name: 'Carteira de Pedidos (Saldos)',
    module: 'Vendas',
    queryId: 'q-carteira',
    ownerId: 'julia',
    description: 'Mesma carteira, com foco nos saldos.',
    publishedTo: ['Comercial'],
    updatedAt: '2026-08-22T10:30:00.000Z',
  },
  {
    id: 'r-carteira-diretoria',
    name: 'Carteira de Pedidos (Diretoria)',
    module: 'Vendas',
    queryId: 'q-carteira',
    ownerId: 'carlos',
    description: 'Visão resumida da carteira para a diretoria.',
    publishedTo: ['Diretoria'],
    updatedAt: '2026-09-02T09:00:00.000Z',
  },
  {
    id: 'r-entregas-produto',
    name: 'Programação de Entregas por Produto',
    module: 'Logística',
    queryId: 'q-entregas',
    ownerId: 'julia',
    description: 'Saldos a entregar nos próximos 30 dias por produto.',
    publishedTo: ['Logística', 'Comercial'],
    updatedAt: '2026-06-12T09:00:00.000Z',
  },
  {
    id: 'r-entregas-data',
    name: 'Programação de Entregas por Data',
    module: 'Logística',
    queryId: 'q-entregas',
    ownerId: 'julia',
    description: 'Entregas previstas ordenadas por data limite.',
    publishedTo: ['Logística'],
    updatedAt: '2026-06-12T09:00:00.000Z',
  },
  {
    id: 'r-abc-empresa',
    name: 'Curva ABC de Itens de Vendas por Empresa',
    module: 'Vendas',
    queryId: 'q-abc',
    ownerId: 'julia',
    description: 'Ranking de produtos por valor vendido, separado por empresa.',
    publishedTo: ['Comercial', 'Diretoria'],
    updatedAt: '2026-06-15T16:20:00.000Z',
  },
  {
    id: 'r-abc',
    name: 'Curva ABC de Itens de Vendas',
    module: 'Vendas',
    queryId: 'q-abc',
    ownerId: 'julia',
    description: 'Ranking geral de produtos por valor vendido.',
    publishedTo: ['Comercial'],
    updatedAt: '2026-06-15T16:20:00.000Z',
  },
  {
    id: 'r-operador',
    name: 'Pedidos por Operador',
    module: 'Vendas',
    queryId: 'q-operador',
    ownerId: 'julia',
    description: 'Quantidade de pedidos por vendedor.',
    publishedTo: ['Comercial'],
    updatedAt: '2026-06-18T11:00:00.000Z',
  },
  {
    id: 'r-fat-mensal',
    name: 'Faturamento Mensal',
    module: 'Faturamento',
    queryId: 'q-fat-mensal',
    ownerId: 'carlos',
    description: 'Total faturado no mês anterior.',
    publishedTo: ['Comercial', 'Financeiro'],
    updatedAt: '2026-07-01T08:45:00.000Z',
  },
  {
    id: 'r-fat-empresa',
    name: 'Faturamento Mensal por Empresa',
    module: 'Faturamento',
    queryId: 'q-fat-mensal',
    ownerId: 'carlos',
    description: 'Total faturado no mês anterior, por empresa.',
    publishedTo: ['Financeiro'],
    updatedAt: '2026-07-01T08:45:00.000Z',
  },
  {
    id: 'r-receitas',
    name: 'Receitas por Tipo',
    module: 'Financeiro',
    queryId: 'q-receitas',
    ownerId: 'julia',
    description: 'Soma das receitas por tipo (licença, manutenção, serviços).',
    publishedTo: ['Financeiro', 'Diretoria'],
    updatedAt: '2026-07-05T13:10:00.000Z',
  },
  {
    id: 'r-clientes-uf',
    name: 'Clientes por UF',
    module: 'Cadastros',
    queryId: 'q-clientes-uf',
    ownerId: 'carlos',
    description: 'Quantidade de clientes ativos por estado.',
    publishedTo: ['Comercial'],
    updatedAt: '2026-07-20T15:00:00.000Z',
  },
  {
    id: 'r-credito',
    name: 'Clientes e Limite de Crédito',
    module: 'Cadastros',
    queryId: 'q-credito',
    ownerId: 'carlos',
    description: 'Limite de crédito por cliente (campo sensível).',
    publishedTo: ['Comercial'],
    updatedAt: '2026-08-02T10:00:00.000Z',
  },
  {
    id: 'r-cancelados',
    name: 'Pedidos Cancelados no Trimestre',
    module: 'Vendas',
    queryId: 'q-cancelados',
    ownerId: 'julia',
    description: 'Pedidos cancelados nos últimos três meses.',
    publishedTo: ['Comercial'],
    updatedAt: '2026-08-10T09:30:00.000Z',
  },
  {
    id: 'r-regiao',
    name: 'Vendas por Região',
    module: 'Vendas',
    queryId: 'q-regiao',
    ownerId: 'carlos',
    description: 'Valor vendido por região da equipe.',
    updatedAt: '2026-09-14T17:00:00.000Z',
  },
  {
    id: 'r-ana-teste',
    name: 'Meus Pedidos em Aberto',
    module: 'Vendas',
    queryId: 'q-ana-teste',
    ownerId: 'ana',
    description: 'Rascunho pessoal criado com o assistente.',
    createdWithAi: true,
    updatedAt: '2026-11-20T14:12:00.000Z',
  },
]

export const INITIAL_REPORTS: Report[] = REPORT_SEEDS.map((r) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  module: r.module,
  queryId: r.queryId,
  ownerId: r.ownerId,
  visibility: r.publishedTo?.length ? 'publicado' : 'pessoal',
  publishedTo: r.publishedTo ?? [],
  createdWithAi: r.createdWithAi ?? false,
  updatedAt: r.updatedAt,
}))

export const MODULES = [...new Set(INITIAL_REPORTS.map((r) => r.module))].sort()

export const INITIAL_AUDIT: AuditEvent[] = [
  {
    id: 'a-seed-1',
    at: '2026-08-22T10:30:00.000Z',
    userId: 'carlos',
    type: 'salvamento',
    description: 'Salvou a versão 2 de "Carteira de pedidos em aberto".',
    highlighted: false,
    reportId: 'r-carteira',
  },
  {
    id: 'a-seed-2',
    at: '2026-09-14T17:00:00.000Z',
    userId: 'carlos',
    type: 'salvamento',
    description: 'Criou o relatório pessoal "Vendas por Região".',
    highlighted: false,
    reportId: 'r-regiao',
  },
  {
    id: 'a-seed-3',
    at: '2026-11-20T14:10:00.000Z',
    userId: 'ana',
    type: 'proposta_gerada',
    description: 'Assistente propôs uma consulta para "meus pedidos em aberto".',
    highlighted: false,
  },
  {
    id: 'a-seed-4',
    at: '2026-11-20T14:12:00.000Z',
    userId: 'ana',
    type: 'salvamento',
    description:
      'Criou o relatório pessoal "Meus Pedidos em Aberto" (criado com IA, revisado por Ana).',
    highlighted: false,
    reportId: 'r-ana-teste',
  },
]
