import type { Field, FieldId, FieldType, Schema, Source, SourceId } from './types'

/**
 * Esquema fictício do ERP da "Distribuidora Horizonte Ltda.".
 * Cada fonte e campo tem um nome técnico (como no banco) e um nome de negócio (o que a UI mostra).
 */

interface FieldSpec {
  key: string
  technicalName: string
  label: string
  type: FieldType
  description?: string
  sensitive?: boolean
  internal?: boolean
  computed?: boolean
  sqlExpression?: string
  additive?: boolean
  countLabel?: string
  enumValues?: string[]
}

function source(
  id: SourceId,
  technicalName: string,
  label: string,
  description: string,
  specs: FieldSpec[],
): Source {
  const fields: Field[] = specs.map((spec) => ({
    ...spec,
    id: `${id}.${spec.key}` as FieldId,
    sourceId: id,
  }))
  return { id, technicalName, label, description, fields }
}

export const SITUACOES_PEDIDO = ['Aberto', 'Faturado', 'Cancelado']
export const EMPRESAS = ['Matriz', 'Filial Sul']
export const SEGMENTOS = ['Varejo', 'Atacado', 'Indústria', 'Serviços']
export const UFS = ['SP', 'MG', 'PR', 'RS', 'SC', 'RJ', 'GO', 'BA']
export const REGIOES = ['Sudeste', 'Sul', 'Centro-Oeste', 'Nordeste']
export const GRUPOS_PRODUTO = ['Embalagens', 'Limpeza', 'Escritório', 'Ferramentas', 'Alimentos']
export const UNIDADES = ['UN', 'CX', 'KG', 'PCT']
export const TIPOS_RECEITA = ['Licença', 'Manutenção', 'Serviços']

export const SCHEMA: Schema = {
  sources: [
    source('pedidos', 'Pedidos', 'Pedidos', 'Pedidos de venda emitidos.', [
      {
        key: 'numero',
        technicalName: 'Num_Pedido',
        label: 'Número do pedido',
        type: 'number',
        countLabel: 'Quantidade de pedidos',
      },
      { key: 'data', technicalName: 'Data_Pedido', label: 'Data do pedido', type: 'date' },
      {
        key: 'situacao',
        technicalName: 'Situacao',
        label: 'Situação',
        type: 'enum',
        enumValues: SITUACOES_PEDIDO,
      },
      {
        key: 'empresa',
        technicalName: 'Empresa',
        label: 'Empresa',
        type: 'enum',
        enumValues: EMPRESAS,
      },
      {
        key: 'vendedorNome',
        technicalName: 'Nome_Vendedor',
        label: 'Vendedor',
        type: 'text',
        description: 'Nome do vendedor registrado no pedido.',
      },
      {
        key: 'clienteCodigo',
        technicalName: 'Cod_Entidade',
        label: 'Código do cliente',
        type: 'number',
        internal: true,
      },
      {
        key: 'vendedorCodigo',
        technicalName: 'Cod_Vendedor',
        label: 'Código do vendedor',
        type: 'number',
        internal: true,
      },
    ]),
    source('itens', 'It_Pedido', 'Itens do pedido', 'Produtos de cada pedido.', [
      { key: 'id', technicalName: 'Id_Item', label: 'Item', type: 'number', internal: true },
      {
        key: 'pedidoNumero',
        technicalName: 'Num_Pedido',
        label: 'Número do pedido',
        type: 'number',
        internal: true,
      },
      {
        key: 'produtoCodigo',
        technicalName: 'Cod_Material',
        label: 'Código do produto',
        type: 'text',
        internal: true,
      },
      {
        key: 'quantidade',
        technicalName: 'Quantidade',
        label: 'Quantidade',
        type: 'number',
        additive: true,
      },
      {
        key: 'saldo',
        technicalName: 'Saldo_Entregar',
        label: 'Saldo a entregar',
        type: 'number',
        additive: true,
      },
      {
        key: 'precoUnitario',
        technicalName: 'Preco_Unitario',
        label: 'Preço unitário',
        type: 'currency',
      },
      {
        key: 'valorTotal',
        technicalName: 'Valor_Total',
        label: 'Valor total',
        type: 'currency',
        computed: true,
        additive: true,
        sqlExpression: '({t}.Quantidade * {t}.Preco_Unitario)',
        description: 'Quantidade × preço unitário.',
      },
      {
        key: 'dataLimite',
        technicalName: 'Data_Limite_Entrega',
        label: 'Data limite de entrega',
        type: 'date',
      },
    ]),
    source('clientes', 'Entidade', 'Clientes', 'Cadastro de clientes.', [
      {
        key: 'codigo',
        technicalName: 'Cod_Entidade',
        label: 'Código do cliente',
        type: 'number',
        countLabel: 'Quantidade de clientes',
      },
      { key: 'nome', technicalName: 'Nome', label: 'Cliente', type: 'text' },
      { key: 'cidade', technicalName: 'Cidade', label: 'Cidade', type: 'text' },
      { key: 'uf', technicalName: 'UF', label: 'UF', type: 'enum', enumValues: UFS },
      {
        key: 'segmento',
        technicalName: 'Segmento',
        label: 'Segmento',
        type: 'enum',
        enumValues: SEGMENTOS,
      },
      {
        key: 'limiteCredito',
        technicalName: 'Limite_Credito',
        label: 'Limite de crédito',
        type: 'currency',
        sensitive: true,
      },
      {
        key: 'documento',
        technicalName: 'CNPJ_CPF',
        label: 'Documento (CNPJ/CPF)',
        type: 'text',
        sensitive: true,
      },
    ]),
    source('produtos', 'Materiais', 'Produtos', 'Cadastro de produtos.', [
      { key: 'codigo', technicalName: 'Cod_Material', label: 'Código do produto', type: 'text' },
      { key: 'descricao', technicalName: 'Descricao', label: 'Produto', type: 'text' },
      {
        key: 'grupo',
        technicalName: 'Grupo',
        label: 'Grupo de produto',
        type: 'enum',
        enumValues: GRUPOS_PRODUTO,
      },
      {
        key: 'unidade',
        technicalName: 'Unidade',
        label: 'Unidade',
        type: 'enum',
        enumValues: UNIDADES,
      },
    ]),
    source('vendedores', 'Vendedores', 'Vendedores', 'Cadastro da equipe de vendas.', [
      {
        key: 'codigo',
        technicalName: 'Cod_Vendedor',
        label: 'Código do vendedor',
        type: 'number',
        internal: true,
      },
      { key: 'nome', technicalName: 'Nome', label: 'Vendedor (cadastro)', type: 'text' },
      {
        key: 'regiao',
        technicalName: 'Regiao',
        label: 'Região',
        type: 'enum',
        enumValues: REGIOES,
      },
      {
        key: 'comissao',
        technicalName: 'Perc_Comissao',
        label: 'Comissão %',
        type: 'percent',
        sensitive: true,
      },
    ]),
    source(
      'historico',
      'HistFinanceiro',
      'Histórico financeiro',
      'Lançamentos financeiros gerados pelos pedidos faturados.',
      [
        { key: 'id', technicalName: 'Id_Lancamento', label: 'Lançamento', type: 'number' },
        {
          key: 'pedidoNumero',
          technicalName: 'Num_Pedido',
          label: 'Número do pedido',
          type: 'number',
          internal: true,
        },
        {
          key: 'tipoReceita',
          technicalName: 'Tipo_Receita',
          label: 'Tipo de receita',
          type: 'enum',
          enumValues: TIPOS_RECEITA,
        },
        {
          key: 'valor',
          technicalName: 'Valor',
          label: 'Valor lançado',
          type: 'currency',
          additive: true,
        },
        {
          key: 'data',
          technicalName: 'Data_Lancamento',
          label: 'Data do lançamento',
          type: 'date',
        },
      ],
    ),
  ],
  relationships: [
    {
      from: 'itens',
      fromKey: 'pedidoNumero',
      to: 'pedidos',
      toKey: 'numero',
      label: 'Cada item pertence a um pedido',
    },
    {
      from: 'itens',
      fromKey: 'produtoCodigo',
      to: 'produtos',
      toKey: 'codigo',
      label: 'Cada item é de um produto',
    },
    {
      from: 'pedidos',
      fromKey: 'clienteCodigo',
      to: 'clientes',
      toKey: 'codigo',
      label: 'Cada pedido é de um cliente',
    },
    {
      from: 'pedidos',
      fromKey: 'vendedorCodigo',
      to: 'vendedores',
      toKey: 'codigo',
      label: 'Cada pedido tem um vendedor',
    },
    {
      from: 'historico',
      fromKey: 'pedidoNumero',
      to: 'pedidos',
      toKey: 'numero',
      label: 'Cada lançamento vem de um pedido',
    },
  ],
}

const FIELD_INDEX = new Map<string, Field>(
  SCHEMA.sources.flatMap((s) => s.fields.map((f) => [f.id, f] as const)),
)

export function getSource(schema: Schema, id: SourceId): Source | undefined {
  return schema.sources.find((s) => s.id === id)
}

/** Busca no esquema completo (uso interno do domínio; a UI deve usar o esquema visível). */
export function getFieldDefinition(id: string): Field | undefined {
  return FIELD_INDEX.get(id)
}

export function findField(schema: Schema, id: string): Field | undefined {
  for (const s of schema.sources) {
    const f = s.fields.find((field) => field.id === id)
    if (f) return f
  }
  return undefined
}

export function sourceOfField(id: string): SourceId {
  return id.split('.')[0] as SourceId
}

/** Rótulo de negócio de um campo, ou o próprio id caso não exista. */
export function fieldLabel(id: string): string {
  return FIELD_INDEX.get(id)?.label ?? id
}

export function sourceLabel(id: SourceId): string {
  return getSource(SCHEMA, id)?.label ?? id
}
