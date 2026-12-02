# Discovery: relatórios sem depender de consultor

## Por que escolhi este problema

<!-- REESCREVER COM MINHAS PALAVRAS -->

Trabalho com ERPs e sistemas financeiros há mais de quatro anos (Sense Inteligência Financeira, Accionar e RadiusNet). Ao assistir ao vídeo de demonstração, o fluxo de criação de relatórios foi o que mais me chamou atenção: é onde a distância entre quem conhece o negócio e quem domina a ferramenta fica mais visível, e onde um erro pode afetar o trabalho de outras pessoas sem que ninguém perceba. Por isso escolhi esse ponto para trazer a IA, com a pessoa no controle.

## Contexto

A plataforma fica entre o banco de dados da empresa e o ERP. Com ela, a empresa cria telas, campos, consultas que viram relatórios, automações e permissões sem programar. O propósito declarado é **autonomia sem abrir mão da segurança**: permissões, auditoria e integridade dos dados.

O desafio pedia atualizar a plataforma para trabalhar com IA a partir de um problema real, sem tirar da pessoa o controle e a segurança. Escolhi o problema observado no vídeo de demonstração do produto atual: **criar um relatório**.

## Personas

### Ana, analista comercial (persona principal)

- **Objetivo:** responder perguntas do dia a dia ("quais clientes têm entrega vencendo este mês?") e montar acompanhamentos recorrentes para a equipe comercial.
- **Sabe:** o negócio, os termos (carteira, saldo, faturado), quais números importam.
- **Não sabe e não deveria precisar saber:** que "cliente" é a tabela `Entidade`, que itens ficam em `It_Pedido` e como as tabelas se ligam.
- **Dores:** depende do consultor para relatórios novos; acha difícil encontrar o relatório certo entre dezenas de nomes parecidos; tem medo de mexer em algo e quebrar o relatório de outra pessoa.

### Carlos, gestor comercial

- **Objetivo:** acompanhar a equipe (vendas por vendedor, comissão, limite de crédito) e distribuir relatórios confiáveis para o grupo Comercial.
- **Dores:** precisa garantir que o relatório publicado está certo; não quer que um ajuste feito por alguém da equipe mude o número que a diretoria vê.

### Júlia, consultora de implantação

- **Objetivo:** configurar a plataforma no cliente e atender os pedidos de relatório.
- **Dores:** gasta tempo com pedidos simples que o próprio cliente poderia resolver; precisa enxergar o SQL para depurar; suas ações têm alto impacto e precisam ser rastreáveis.

## Fluxo atual observado

Passo a passo do vídeo de demonstração do produto:

1. Navegar por uma **árvore de módulos** até a área de relatórios.
2. Abrir uma **lista com centenas de relatórios** de nomes parecidos (ex.: "Carteira de Pedidos", "Carteira de Pedidos (Saldos)"…).
3. Abrir o **designer de relatórios**.
4. Abrir o **gerador de consultas**, com cerca de dez abas: Tabelas, Relacionamentos, Campos, Filtros, Grupos, Filtro de Grupos, Ordenação, Agrupamento de Filtros e Lista de Consultas para UNION.
5. O gerador produz **SQL com vários `INNER JOIN … WITH(NOLOCK)`**.
6. Ir para um **designer de layout técnico**.
7. Só então rodar um **teste de impressão** para ver o resultado.

### Pontos de atrito

| Atrito                                                                                                               | Consequência                                                                  |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Exige conhecer nomes técnicos de tabelas e campos (`It_Pedido`, `Entidade`, `HistFinanceiro`, `Naturezas_Operacao`). | O analista de negócio não consegue começar sozinho.                           |
| Exige saber como as tabelas se relacionam.                                                                           | Erros de join silenciosos: linhas duplicadas e totais errados.                |
| O resultado só aparece no fim, no teste de impressão.                                                                | O ciclo de tentativa e erro é longo e caro.                                   |
| Uma consulta pode ser usada por vários relatórios ("Locais dependentes desta consulta").                             | Editar uma consulta pode quebrar o relatório de outra pessoa sem aviso claro. |
| Lista longa de relatórios de nomes parecidos.                                                                        | A pessoa recria o que já existe ou usa o relatório errado.                    |

## Referências estudadas

Escritas de forma genérica, a partir do que é público sobre cada produto ou padrão, sem dados ou citações inventadas.

| Referência                              | O que observei                                                                                                                                                                  | Como usei                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Metabase**                            | Permite fazer perguntas sobre os dados em termos de negócio, escolhendo tabela, filtros e resumos por uma interface guiada, sem escrever SQL. O SQL fica como caminho avançado. | Estrutura da proposta em blocos (fontes, filtros, resumo, agrupamento, ordenação) e SQL como visualização avançada.                                               |
| **Looker / LookML**                     | Uma camada semântica define, uma vez, nomes amigáveis, relacionamentos e métricas. Quem consulta usa os nomes de negócio.                                                       | O esquema tem nome técnico e nome amigável para cada fonte e campo, e os relacionamentos ficam declarados. O agente "liga" as fontes sem a pessoa saber de joins. |
| **Notion AI e GitHub Copilot**          | A IA sugere e a pessoa aceita, rejeita ou edita. A sugestão fica visualmente distinta até ser aceita.                                                                           | Cor própria para a IA; cada bloco tem aceitar, editar e remover; "sugerido pela IA" e "definido por você" são marcadores diferentes.                              |
| **Linear e Figma**                      | Desfazer está sempre disponível e o histórico de versões é parte natural do fluxo, o que reduz o medo de errar.                                                                 | Toast com Desfazer após salvar, restaurar ou remover um bloco; histórico de versões com restauração que não apaga nada.                                           |
| **Padrões human-in-the-loop**           | Em ações com efeito real, a IA propõe e uma pessoa aprova; ações irreversíveis exigem confirmação.                                                                              | A IA não salva, não publica e não sobrescreve. Sobrescrever algo compartilhado exige digitar o nome do relatório.                                                 |
| **Google PAIR (People + AI Guidebook)** | Diretrizes como explicar o que a IA fez, permitir que a pessoa corrija e calibrar a confiança para evitar tanto o excesso quanto a falta dela.                                  | Cada bloco traz o motivo e o grau de confiança; blocos de baixa confiança exigem revisão explícita; o agente pergunta quando o pedido é ambíguo.                  |

## Hipótese

> Se analistas puderem descrever o relatório em linguagem natural e revisar a proposta em blocos de negócio, criarão relatórios sem consultor, com segurança equivalente ou maior.

**Por que "equivalente ou maior":** hoje a segurança depende de o consultor fazer tudo certo. Na proposta, permissões, somente leitura e análise de impacto são garantidos pelo sistema, independentemente de quem monta o relatório.

## Métricas

| Métrica                                          | Como medir                                                   | Sinal de sucesso                                                         |
| ------------------------------------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Tempo até o primeiro relatório útil              | Do primeiro pedido na conversa até o primeiro salvamento.    | Cair de dias (com chamado ao consultor) para minutos.                    |
| % de relatórios criados sem chamado ao consultor | Relatórios salvos por analistas ÷ total de relatórios novos. | Crescer mês a mês.                                                       |
| Taxa de propostas editadas antes de salvar       | Salvamentos com pelo menos um bloco editado ou removido.     | Nem 0% (sinal de aceite cego) nem muito alta (sinal de propostas ruins). |
| Taxa de recusa e de desfazer                     | Propostas descartadas e salvamentos desfeitos.               | Estável ou em queda à medida que o agente melhora.                       |
| Incidentes de consulta sobrescrita indevidamente | Chamados de "meu relatório mudou sozinho".                   | **Meta: zero.**                                                          |

## O que ficou de fora e por quê

| Fora do escopo                        | Motivo                                                                                                                                                                                              |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layout de impressão e designer visual | O problema central é montar a consulta certa. O layout é uma segunda etapa, que pode reaproveitar o mesmo padrão de proposta e revisão.                                                             |
| Automações                            | Têm efeito de escrita e agendamento. Exigem um desenho de segurança próprio.                                                                                                                        |
| Criação de telas e campos             | Altera a estrutura da plataforma. Não é para o mesmo público nem tem o mesmo risco.                                                                                                                 |
| LLM real                              | O objetivo do protótipo é validar a experiência e os limites de segurança. Um agente determinístico torna a demonstração reproduzível e os testes confiáveis. A interface está pronta para a troca. |
| UNION e consultas complexas           | Cobrem uma minoria dos casos e aumentam muito a superfície de erro. Continuam disponíveis no gerador avançado para consultores.                                                                     |
| Multiempresa                          | Adiciona uma dimensão de permissão (empresa) que não muda o desenho da interação. O campo "Empresa" existe como dado comum.                                                                         |

## Riscos e mitigação

| Risco                                                                    | Mitigação no protótipo                                                                                                                                                                                   | Mitigação em produção                                                                                              |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Alucinação** (campo inexistente, filtro errado, interpretação errada)  | O agente só usa o esquema que recebe; uma barreira final bloqueia qualquer referência fora dele; cada bloco mostra o motivo; baixa confiança exige revisão; a prévia mostra o resultado antes de salvar. | Saída estruturada validada contra o esquema; conjunto de avaliação com pedidos reais.                              |
| **Vazamento de dados**                                                   | O agente nunca recebe linhas de dados, só o esquema permitido à pessoa. Campos restritos chegam apenas como nome. A execução da prévia checa a permissão de novo.                                        | O mesmo, com o esquema montado no servidor a partir da permissão real e com registro do que foi enviado ao modelo. |
| **Excesso de confiança** (aceitar tudo sem ler)                          | Cor própria para a IA até a revisão; resumo em linguagem natural antes de salvar; confirmação explícita dos pontos de baixa confiança; "Revisado por Ana" fica registrado na versão.                     | Medir a taxa de aceite sem edição e testar variações da revisão.                                                   |
| **Efeito sobre outras pessoas**                                          | Análise de impacto; "nova consulta" como padrão; sobrescrever exige permissão e digitar o nome; desfazer; histórico de versões.                                                                          | O mesmo, com notificação aos donos dos relatórios afetados.                                                        |
| **Pedido de ação perigosa** ("apaga", "muda o preço", "me dá permissão") | O agente recusa e explica o limite. A recusa é auditada. Mesmo que não recusasse, não há caminho de escrita: o SQL é validado como `SELECT`.                                                             | O mesmo; a conexão do recurso de relatórios com o banco usaria um usuário somente leitura.                         |
