# Como usei IA neste projeto

## Ferramentas usadas

| Ferramenta              | Para quê                                                                                                                                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code (Anthropic) | Implementação do protótipo, testes e primeira versão da documentação, a partir de um prompt detalhado que escrevi.                                                                                                    |
| Claude (chat)           | Análise do vídeo de demonstração do produto, apoio no discovery e na formulação da proposta, escrita do prompt de implementação e revisão do resultado (rodando os testes e o build e testando o fluxo no navegador). |

## O que a IA gerou

A partir de um prompt que escrevi com o problema, a proposta, a divisão Pessoa × IA, a stack, a estrutura de pastas e os critérios de aceite, o Claude Code gerou:

- Configuração do projeto: Vite, React, TypeScript estrito, Tailwind v4, Vitest, Testing Library, Prettier e oxlint.
- Tokens de cor, tipografia, espaçamento, raio e sombra, e os componentes do design system.
- Domínio: esquema fictício com nomes técnicos e amigáveis, permissões em funções puras, execução de consultas em memória, geração e validação de SQL somente leitura, análise de impacto, diff entre propostas.
- Dados fictícios com semente fixa.
- Agente simulado com os roteiros previstos (proposta, refinamento com diff, ambiguidade, campo bloqueado, recusa de ação perigosa, não entendido) e a interface `AgentProvider`.
- Telas: lista de relatórios, construtor em 3 áreas, revisão e salvamento, histórico de versões, auditoria e página do design system.
- 125 testes automatizados.
- README, discovery, decisões, contrato do agente e este documento.

## Onde precisei corrigir e por quê

| O que a IA fez                                                                                                                                                                | Como percebi                                                                                 | O que mudei e por quê                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O título do relatório ficava preso à primeira sugestão: ao pedir um relatório diferente, a proposta mudava mas o nome não. Os testes passavam porque nenhum cobria esse caso. | Na revisão, testando o fluxo no navegador em sequência (um pedido e depois outro diferente). | O nome sugerido passa a acompanhar propostas novas, mas nunca sobrescreve um nome editado pela pessoa. É o mesmo princípio do resto da proposta: a IA sugere, mas o que a pessoa definiu não é alterado sem ela. Adicionei testes. |
| Os botões de opção da resposta de recusa saíam da borda do balão do chat.                                                                                                     | Na revisão visual da recusa a "apaga os pedidos cancelados".                                 | Quebra de linha e largura máxima nos botões de opção. É um detalhe, mas justamente na mensagem que explica um limite de segurança.                                                                                                 |
| O roteiro de vídeo gerado tinha 17 passos para 10 minutos.                                                                                                                    | Ao planejar a gravação.                                                                      | Reduzi para 6 blocos focados no problema, no caminho feliz, na segurança e na divisão Pessoa × IA. O roteiro completo continua no README.                                                                                          |

Além disso, durante a própria execução, o Claude Code encontrou e corrigiu sozinho três problemas. Esses foram corrigidos pela ferramenta, não por mim:

- **`--` dentro de textos na validação do SQL:** a checagem de "somente leitura" tratava `--` dentro de um valor de filtro como início de comentário, e um valor malicioso quebrava a análise. Passou a ler o SQL caractere a caractere, respeitando os textos.
- **Closure antiga no Desfazer:** o botão Desfazer do aviso guardava uma versão antiga do estado e não encontrava a ação a desfazer. Passou a ler sempre o estado mais recente.
- **Rolagem do construtor:** a página inteira rolava em vez de cada uma das três áreas, e a conversa sumia da tela. O layout passou a ter altura fixa, com rolagem própria em cada área.

## O que não deleguei à IA

- A decisão final sobre o problema e a proposta: a IA ajudou a analisar o vídeo e levantar opções, e eu escolhi focar em relatórios porque é onde a dependência do consultor e o risco de quebrar outros relatórios aparecem mais claramente.
- A aprovação da divisão Pessoa × IA e dos limites de segurança (agente só vê o esquema, só leitura, salvar e publicar como decisões humanas).
- A revisão do resultado: rodar testes, build e o fluxo completo, e decidir o que precisava ser corrigido.
- A gravação e a narração do vídeo.
- O entendimento do código entregue: revisei as partes de segurança (`enforceVisibleSchema`, `assertReadOnlySql`, `permissions.ts`, `impact.ts`) e o Desfazer antes de entregar.
