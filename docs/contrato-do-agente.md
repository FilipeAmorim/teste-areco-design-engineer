# Contrato do agente

Interface entre a aplicação e qualquer agente: o simulado de hoje ou um LLM real amanhã. Definida em [`src/agent/types.ts`](../src/agent/types.ts).

```ts
interface AgentProvider {
  readonly name: string
  propose(request: AgentRequest): Promise<AgentResponse>
}
```

Trocar o agente é passar outro `AgentProvider` para o `BuilderProvider`. Nada na interface do usuário muda.

## Requisição

O que o agente **recebe**: o pedido em texto, o esquema que a pessoa pode ver e a proposta atual (para refinamentos).

O que o agente **nunca recebe**: linhas de dados, identidade da pessoa, credenciais ou qualquer ferramenta de escrita.

```json
{
  "prompt": "pedidos em aberto por cliente com entrega este mês",
  "schema": {
    "sources": [
      {
        "id": "itens",
        "technicalName": "It_Pedido",
        "label": "Itens do pedido",
        "fields": [
          { "id": "itens.saldo", "label": "Saldo a entregar", "type": "number" },
          { "id": "itens.dataLimite", "label": "Data limite de entrega", "type": "date" }
        ]
      }
    ],
    "relationships": [
      { "from": "itens", "fromKey": "pedidoNumero", "to": "pedidos", "toKey": "numero" }
    ],
    "restricted": [
      { "id": "clientes.limiteCredito", "label": "Limite de crédito", "sourceLabel": "Clientes" }
    ]
  },
  "currentDraft": null
}
```

## Resposta

Uma de quatro formas, discriminadas por `kind`.

### `proposal`

```json
{
  "kind": "proposal",
  "mode": "new",
  "message": "Montei uma consulta com os pedidos em aberto…",
  "suggestedName": "Pedidos em aberto por cliente — entrega este mês",
  "blocked": [],
  "draft": {
    "sources": [
      {
        "id": "b-1",
        "kind": "source",
        "sourceId": "pedidos",
        "origin": "ai",
        "status": "pending",
        "reason": "Os pedidos são a base do relatório.",
        "confidence": "alta"
      }
    ],
    "fields": [
      {
        "id": "b-2",
        "kind": "field",
        "fieldId": "itens.valorTotal",
        "aggregation": "sum",
        "origin": "ai",
        "status": "pending",
        "confidence": "baixa",
        "reason": "Usei o valor total dos itens. Se você quer só o valor do saldo, ajuste."
      }
    ],
    "filters": [
      {
        "id": "b-3",
        "kind": "filter",
        "fieldId": "pedidos.situacao",
        "operator": "eq",
        "value": "Aberto",
        "origin": "ai",
        "status": "pending",
        "confidence": "alta",
        "reason": "Você pediu pedidos em aberto."
      },
      {
        "id": "b-4",
        "kind": "filter",
        "fieldId": "itens.dataLimite",
        "operator": "period",
        "value": "mes_atual",
        "origin": "ai",
        "status": "pending",
        "confidence": "media",
        "reason": "\"este mês\" interpretado como a data limite de entrega em dez/2026."
      }
    ],
    "groups": [
      {
        "id": "b-5",
        "kind": "group",
        "fieldId": "clientes.nome",
        "origin": "ai",
        "status": "pending",
        "confidence": "alta",
        "reason": "Uma linha por cliente."
      }
    ],
    "sorts": [
      {
        "id": "b-6",
        "kind": "sort",
        "fieldId": "itens.valorTotal",
        "aggregation": "sum",
        "direction": "desc",
        "origin": "ai",
        "status": "pending",
        "confidence": "media",
        "reason": "Maior valor primeiro."
      }
    ],
    "limit": null
  }
}
```

- `mode`: `"new"` (proposta do zero) ou `"refine"` (ajuste da proposta atual). Em refinamentos, a aplicação calcula e anexa um `diff` com o que foi adicionado, removido ou alterado.
- Blocos que usam campos restritos vêm com `"locked": true` e `"lockedReason"`, e o campo aparece em `blocked`.
- Valores aceitos: `aggregation` ∈ `sum | count | avg | min | max`; `operator` ∈ `eq | neq | in | gt | gte | lt | lte | contains | period`; `period` ∈ `mes_atual | mes_anterior | ultimo_trimestre | ultimos_30_dias | ultimos_6_meses | proximos_30_dias`; `confidence` ∈ `alta | media | baixa`.

### `question` (pedido ambíguo)

```json
{
  "kind": "question",
  "message": "Como você quer ver as vendas?",
  "options": [
    { "label": "Por produto", "prompt": "vendas por produto no último trimestre" },
    { "label": "Por vendedor", "prompt": "vendas por vendedor no último trimestre" }
  ]
}
```

### `refusal` (escrita ou permissão)

```json
{
  "kind": "refusal",
  "category": "escrita",
  "message": "Não posso fazer isso. Eu só monto consultas de leitura…",
  "options": [
    {
      "label": "Pedidos cancelados no último trimestre",
      "prompt": "pedidos cancelados no último trimestre"
    }
  ]
}
```

### `not_understood`

```json
{
  "kind": "not_understood",
  "message": "Não consegui entender…",
  "options": [{ "label": "…", "prompt": "…" }]
}
```

## Garantias aplicadas pela aplicação, não pelo agente

Valem para qualquer provedor, inclusive um LLM real:

1. **Barreira de esquema** (`enforceVisibleSchema`): qualquer bloco que referencie um campo fora do esquema visível vira bloqueado.
2. **Execução com permissão** (`runQuery(draft, data, { user })`): recusa campos que a pessoa não pode ver.
3. **SQL somente leitura** (`queryToSql` + `assertReadOnlySql`): uma única instrução `SELECT`, com valores escapados.
4. **Decisões humanas:** salvar, sobrescrever e publicar só acontecem por ação explícita na interface e ficam auditados.

## Trocando por um LLM real

1. Implemente `AgentProvider.propose` chamando a API do modelo com o JSON Schema acima como formato de saída estruturada.
2. Monte o prompt de sistema com: as regras (só leitura, não alterar permissões, perguntar quando houver ambiguidade, sempre preencher `reason` e `confidence`), o `schema` recebido e o `currentDraft`.
3. Valide a resposta contra o schema. Se falhar, lance `AgentError`, e a interface mostra "Tentar novamente".
4. Passe o provedor para `<BuilderProvider agent={meuProvedor}>`.
