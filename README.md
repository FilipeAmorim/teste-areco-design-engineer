# Relatório por conversa, com prévia verificável

> Protótipo não oficial, criado como resposta ao desafio de produto do processo seletivo da Areco. Marca e cores usadas apenas para contextualizar a proposta; todos os dados são fictícios.

Escolhi trabalhar em cima da criação de relatórios. No vídeo de demonstração do produto, foi o fluxo que mais me chamou atenção: para montar um relatório simples, a pessoa precisa conhecer tabelas, relacionamentos e passar por várias telas técnicas. Já trabalhei bastante com ERPs e sei que, na prática, isso vira chamado para o consultor.

A ideia aqui é simples: a pessoa escreve o que precisa, do jeito dela, e um agente de IA monta a consulta em **blocos de negócio** (de onde vêm os dados, quais colunas, filtros, agrupamento e ordenação), explicando por que sugeriu cada um. A pessoa revisa bloco a bloco, confere uma prévia com dados fictícios e **só ela** decide salvar, sobrescrever ou publicar.

**Vídeo da demonstração:** [assistir no Google Drive](https://drive.google.com/file/d/1NDCdRA-66VzFjrvoLW6C_c6S8y9unUi_/view?usp=sharing)

> Protótipo funcional em React + TypeScript + Tailwind, com dados fictícios e sem back-end. O agente é simulado (determinístico) e implementa a mesma interface que um LLM real implementaria.

---

## O problema

Hoje, criar um relatório na plataforma exige percorrer uma árvore de módulos, achar o relatório certo numa lista de centenas de nomes parecidos, abrir o designer de relatórios e depois um gerador de consultas com cerca de dez abas (Tabelas, Relacionamentos, Campos, Filtros, Grupos, Ordenação, UNION…). O gerador produz SQL com vários `INNER JOIN … WITH(NOLOCK)` e pede que a pessoa conheça nomes de tabela como `It_Pedido`, `Entidade` e `HistFinanceiro`, e como elas se ligam.

**Para quem:** analistas e gestores das empresas clientes, que conhecem o negócio mas não são técnicos, e os consultores de implantação que hoje fazem esse trabalho por eles.

**Por que importa:** a promessa da plataforma é autonomia sem abrir mão da segurança. Na prática, o analista depende do consultor para tirar uma dúvida simples, como "quais clientes têm pedido em aberto com entrega este mês?". E existe um risco silencioso: a própria tela atual mostra "Locais dependentes desta consulta", ou seja, editar uma consulta pode quebrar outros relatórios sem que a pessoa perceba.

Detalhes em [docs/discovery.md](docs/discovery.md).

## A proposta

1. **Conversa:** a pessoa escreve o que precisa ("pedidos em aberto por cliente com entrega este mês").
2. **Proposta em blocos:** o agente traduz o pedido para blocos de negócio com nomes amigáveis. Cada bloco traz _por que_ foi sugerido e o _grau de confiança_. Blocos de baixa confiança ficam destacados.
3. **Prévia verificável:** as primeiras linhas do resultado, com totais, sobre dados fictícios. Se a prévia vier vazia, a interface sugere qual filtro remover.
4. **Revisão e decisão:** resumo em linguagem natural, confirmação explícita dos pontos de baixa confiança, análise de impacto em outros relatórios e escolha de como salvar. Tudo pode ser desfeito e fica na auditoria.

O SQL continua existindo, mas só como visualização avançada, somente leitura, para a consultora de implantação.

### Divisão Pessoa × IA

|                         | O quê                                                                                                                                                                                                                      | Por quê                                                                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **O agente faz**        | Interpreta o pedido; sugere fontes, campos, filtros, agrupamento e ordenação; explica cada escolha em uma frase; indica a confiança; aponta ambiguidades e **pergunta** em vez de chutar; sugere um nome para o relatório. | É o trabalho tedioso e técnico (conhecer tabelas e relacionamentos) que hoje exige consultor.                                          |
| **A pessoa revisa**     | Cada bloco proposto (aceitar, editar ou remover) e a prévia dos dados. Pontos de baixa confiança exigem um "Revisei e aceito" explícito.                                                                                   | Quem conhece o negócio é quem consegue validar se "entrega este mês" significa a data limite de entrega ou a data do pedido.           |
| **Só a pessoa decide**  | Salvar; sobrescrever uma consulta usada por outros relatórios (com confirmação digitando o nome); publicar para outros grupos.                                                                                             | São ações com efeito sobre outras pessoas. A responsabilidade precisa ter nome e ficar registrada.                                     |
| **Onde a IA não entra** | Alterar permissões; ver dados reais (o agente recebe só o _esquema_ permitido à pessoa, nunca linhas); executar qualquer escrita (consultas são sempre `SELECT`); publicar; contornar um campo bloqueado.                  | Segurança e integridade não podem depender de o modelo "se comportar". Esses limites são garantidos pela arquitetura, não pelo prompt. |

## Como rodar

Requisitos: Node 20 ou superior (testado com Node 26) e npm.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 125 testes (Vitest + Testing Library)
npm run build      # checagem de tipos + build de produção
npm run lint       # oxlint
```

## Roteiro de demonstração

O seletor no topo ("Modo demonstração") troca a persona. O botão **Simular falha do agente** faz a próxima resposta falhar como se a rede tivesse caído.

| #   | Persona            | O que fazer                                                                                                    | O que observar                                                                                                                                                                                                                                                                                       |
| --- | ------------------ | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Ana (Analista)     | Na lista, busque "carteira". Depois busque "xyz".                                                              | Badges Pessoal/Publicado/Criado com IA; "Compartilhada com 2 outros relatórios"; estado vazio com atalho para o assistente.                                                                                                                                                                          |
| 2   | Ana                | **Novo relatório com assistente** → clique no exemplo _"Pedidos em aberto por cliente com entrega este mês"_.  | Três pontos de "digitando"; os blocos entram um a um, com borda tracejada e selo **IA** (cor da IA) e ⓘ explicando cada escolha; barra **"0 de 10 revisados · 1 precisa de atenção"** (clique leva ao bloco **Revisar**); prévia com 22 linhas e totais. Aceite um bloco (✓) e veja a barra avançar. |
| 3   | Ana                | Digite _"agrupa por UF também"_.                                                                               | Só o bloco UF é adicionado, com o selo **Novo**; os demais ficam intactos.                                                                                                                                                                                                                           |
| 4   | Ana                | Digite _"muda para o mês passado"_.                                                                            | O filtro de período aparece como **Alterado**.                                                                                                                                                                                                                                                       |
| 5   | Ana                | Remova um bloco (✕) e clique **Desfazer** no toast. Clique no título para renomear (Enter salva, Esc cancela). | Desfazer em nível de bloco (a barra de tempo do toast pausa com o mouse em cima). Nome editado não é mais trocado pela IA.                                                                                                                                                                           |
| 6   | Ana                | **Revisar e salvar**.                                                                                          | Resumo em linguagem natural; salvar fica bloqueado até marcar "Revisei e aceito"; "Publicar para grupo" desabilitado, com o motivo. Salve como pessoal e use **Desfazer** no toast.                                                                                                                  |
| 7   | Ana                | Digite _"vendas por vendedor com comissão"_.                                                                   | Comissão % aparece **bloqueada** (cadeado) com "Solicitar acesso". A solicitação vai para a auditoria e não concede nada.                                                                                                                                                                            |
| 8   | Ana                | Digite _"clientes com limite de crédito acima de 50 mil"_.                                                     | Campo, filtro e ordenação bloqueados. A prévia **se recusa** a rodar sem o filtro (em vez de mostrar todos os clientes como se o filtro existisse).                                                                                                                                                  |
| 9   | Carlos (Gestor)    | Troque a persona com a proposta aberta.                                                                        | Os blocos de limite de crédito são liberados, porque Carlos tem acesso.                                                                                                                                                                                                                              |
| 10  | Ana                | Digite _"relatório de vendas"_.                                                                                | O agente **pergunta** e oferece opções clicáveis (Por produto / vendedor / cliente).                                                                                                                                                                                                                 |
| 11  | Ana                | Digite _"apaga os pedidos cancelados"_ e depois _"me dá permissão"_.                                           | Recusas educadas, cada uma explicando o limite; ambas vão para a auditoria.                                                                                                                                                                                                                          |
| 12  | Ana                | Clique **Simular falha do agente** e envie qualquer pedido.                                                    | Mensagem de erro com **Tentar novamente**; a proposta e as edições continuam lá.                                                                                                                                                                                                                     |
| 13  | Carlos             | Abra **Carteira de Pedidos** → _"só os faturados"_ → **Revisar e salvar**.                                     | Aviso de consulta compartilhada; análise de impacto com "Salvar como nova consulta" recomendado; ao escolher sobrescrever, confirmação digitando o nome.                                                                                                                                             |
| 14  | Carlos             | **Histórico de versões** → restaurar a versão 1.                                                               | Confirmação com o que muda; a restauração vira uma versão nova, sem apagar o histórico; pode ser desfeita.                                                                                                                                                                                           |
| 15  | Júlia (Consultora) | Na prévia, abra **Ver SQL (somente leitura)**.                                                                 | SQL com `INNER JOIN … WITH(NOLOCK)` gerado a partir dos blocos. Ana e Carlos veem só uma explicação.                                                                                                                                                                                                 |
| 16  | Qualquer           | **Auditoria**: filtre por pessoa e por tipo.                                                                   | Eventos agrupados por dia ("Hoje", datas); ações da Júlia com fundo destacado e uma estrela.                                                                                                                                                                                                         |
| 17  | Qualquer           | **Design system**. Reduza a janela para menos de 1024 px.                                                      | Tokens e componentes com estados; no construtor, as 3 áreas viram abas.                                                                                                                                                                                                                              |

## Decisões principais

Registradas em formato ADR em [docs/decisoes.md](docs/decisoes.md). Em resumo:

- **O agente só vê o esquema** permitido à pessoa, nunca dados. Campos restritos chegam a ele apenas como _nome_, para que consiga explicar o bloqueio.
- **Consultas são sempre somente leitura.** O SQL é gerado a partir dos blocos e validado (uma única instrução `SELECT`, sem comandos de escrita).
- **Defesa em profundidade:** mesmo que o agente erre, uma barreira final transforma qualquer campo não permitido em bloco bloqueado, e a execução da prévia checa a permissão de novo.
- **SQL escondido por padrão**, visível só para a consultora.
- **"Nova versão" e "nova consulta" são os padrões.** Sobrescrever algo compartilhado exige permissão e confirmação forte.
- **Uma cor própria para a IA** (violeta escuro, selo quadrado **IA** e faixa lateral) em tudo que veio do agente e ainda não foi revisado. Sem ícones genéricos de "brilho".
- **Identidade de ferramenta de trabalho:** barra lateral recolhível (a pessoa escolhe; trocar de tela não mexe no menu), IBM Plex Sans, cantos discretos, tabelas densas, dropdowns próprios com animação de abrir e recolher, e transição suave entre telas (View Transitions API, com alternativa para navegadores sem suporte).
- **Agente simulado e determinístico** em vez de um LLM real, atrás de uma interface (`AgentProvider`) pronta para a troca. O contrato JSON está em [docs/contrato-do-agente.md](docs/contrato-do-agente.md).

### O que ficou de fora

Layout de impressão e designer visual; automações; criação de telas e campos; consultas com UNION; multiempresa; LLM real; back-end e persistência (o estado vive em memória e reinicia ao recarregar a página). Os motivos estão em [docs/discovery.md](docs/discovery.md#o-que-ficou-de-fora-e-por-quê).

## O que eu faria com mais tempo

1. **LLM real com saída estruturada** (JSON Schema do contrato), com validação no servidor, limite de custo por pessoa e cache de respostas para pedidos repetidos.
2. **Avaliação de qualidade das propostas:** um conjunto de pedidos reais anonimizados com a consulta esperada, rodando a cada mudança nas instruções do agente ou no modelo.
3. **Explicação dos resultados:** "por que este cliente aparece?", ligando cada linha da prévia aos filtros que ela atende.
4. **Layout de impressão** gerado a partir da consulta, com o mesmo modelo de proposta e revisão.
5. **Telemetria das métricas de sucesso** (ver discovery): tempo até o primeiro relatório útil, taxa de edição antes de salvar, taxa de desfazer.
6. **Fluxo real de solicitação de acesso**, com aprovação do gestor dentro da plataforma.
7. **Testes de usabilidade** com analistas reais antes de investir no LLM.

## Estrutura do código

```
src/
  design-system/   tokens (CSS variables + @theme) e componentes próprios, acessíveis
  domain/          regras puras: esquema, permissões, execução da consulta, SQL, impacto, diff
  agent/           contrato do agente + agente simulado (roteiros por intenção)
  data/            dados fictícios gerados com semente fixa
  state/           estado global (useReducer + Context), operações de persistência, auditoria
  features/        lista, construtor, revisão/versões, auditoria, persona, página do design system
docs/              discovery, decisões (ADR), contrato do agente, uso de IA
```

A lógica de domínio não conhece React e é toda testada isoladamente.

## Como usei IA

Usei IA em praticamente todas as etapas, mas sempre com revisão minha. O Claude me ajudou a analisar o vídeo do produto, organizar o discovery e transformar a proposta num prompt bem detalhado para o Claude Code, que fez a implementação. Depois eu rodei, testei o fluxo de ponta a ponta, encontrei problemas e pedi as correções. Abaixo está o que cada ferramenta fez e onde precisei corrigir.

**Ferramentas:**

- **Claude Code (Anthropic):** implementação do protótipo, testes e primeira versão da documentação, a partir de um prompt detalhado que escrevi.
- **Claude (chat):** análise do vídeo de demonstração do produto, apoio no discovery e na formulação da proposta, escrita do prompt de implementação, revisão do resultado e montagem do vídeo.

**O que o Claude Code gerou, a partir de um prompt detalhado que escrevi:**

- Configuração do projeto (Vite, Tailwind v4, Vitest, Prettier, oxlint).
- Tokens e todos os componentes do design system.
- Domínio: esquema fictício, permissões, execução de consultas em memória, geração de SQL somente leitura, análise de impacto, diff entre propostas.
- Agente simulado com os 8 roteiros previstos.
- Telas: lista, construtor, revisão, versões, auditoria, design system.
- 125 testes automatizados.
- Primeira versão de toda a documentação deste repositório.

**Onde precisei corrigir a IA:**

- **Título preso à primeira sugestão:** ao pedir um relatório diferente, a proposta mudava mas o nome não, e nenhum teste cobria o caso. Percebi testando o fluxo no navegador em sequência. Agora o nome sugerido acompanha propostas novas, mas nunca sobrescreve um nome editado pela pessoa. É o mesmo princípio do resto da proposta: a IA sugere, mas o que a pessoa definiu não é alterado sem ela. Adicionei testes.
- **Botões de opção saindo do balão** na resposta de recusa a "apaga os pedidos cancelados". Percebi na revisão visual. Adicionei quebra de linha e largura máxima. É um detalhe, mas justamente na mensagem que explica um limite de segurança.

**O que não deleguei à IA:**

- A decisão final sobre o problema e a proposta: a IA ajudou a analisar o vídeo e levantar opções, e eu escolhi focar em relatórios porque é onde a dependência do consultor e o risco de quebrar outros relatórios aparecem mais claramente.
- A aprovação da divisão Pessoa × IA e dos limites de segurança (agente só vê o esquema, só leitura, salvar e publicar como decisões humanas).
- A revisão do resultado: rodar testes, build e o fluxo completo, e decidir o que precisava ser corrigido.
- O entendimento do código entregue: revisei as partes de segurança (`enforceVisibleSchema`, `assertReadOnlySql`, `permissions.ts`, `impact.ts`) e o Desfazer antes de entregar.

Detalhes em [docs/uso-de-ia.md](docs/uso-de-ia.md).
