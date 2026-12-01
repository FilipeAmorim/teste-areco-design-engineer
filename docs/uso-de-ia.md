# Como usei IA neste projeto

> Template para o candidato preencher. Os trechos marcados com [PREENCHER] são relatos pessoais. Os demais são fatos sobre o que foi gerado.

## Ferramentas usadas

| Ferramenta              | Para quê                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Claude Code (Anthropic) | Implementação do protótipo, testes e primeira versão da documentação, a partir de um prompt detalhado escrito por mim. |
| [PREENCHER]             | [PREENCHER: por exemplo, apoio no discovery, revisão de texto, roteiro do vídeo.]                                      |

## O que a IA gerou

A partir de um prompt com o problema, a proposta, a divisão Pessoa × IA, a stack, a estrutura de pastas e os critérios de aceite, o Claude Code gerou:

- Configuração do projeto: Vite, React, TypeScript estrito, Tailwind v4, Vitest, Testing Library, Prettier e oxlint.
- Tokens de cor, tipografia, espaçamento, raio e sombra, e os componentes do design system.
- Domínio: esquema fictício com nomes técnicos e amigáveis, permissões em funções puras, execução de consultas em memória, geração e validação de SQL somente leitura, análise de impacto, diff entre propostas.
- Dados fictícios com semente fixa.
- Agente simulado com os roteiros pedidos (proposta, refinamento com diff, ambiguidade, campo bloqueado, recusa de ação perigosa, não entendido) e a interface `AgentProvider`.
- Telas: lista de relatórios, construtor em 3 áreas, revisão e salvamento, histórico de versões, auditoria e página do design system.
- 99 testes automatizados.
- README, discovery, decisões, contrato do agente e este template.

## Onde precisei corrigir e por quê

[PREENCHER: liste casos concretos. Sugestão de formato:]

| O que a IA fez | Como percebi | O que mudei e por quê |
| -------------- | ------------ | --------------------- |
| [PREENCHER]    | [PREENCHER]  | [PREENCHER]           |
| [PREENCHER]    | [PREENCHER]  | [PREENCHER]           |

Alguns pontos que o próprio Claude Code identificou e corrigiu durante a implementação, registrados no `RELATORIO_IMPLEMENTACAO.md`, podem servir de ponto de partida para a revisão: o tratamento de `--` dentro de textos na validação do SQL, a closure antiga no Desfazer e a rolagem do construtor.

## O que não deleguei à IA

[PREENCHER: por exemplo]

- [PREENCHER: a escolha do problema a partir do vídeo de demonstração.]
- [PREENCHER: a divisão do que a IA faz e do que só a pessoa decide.]
- [PREENCHER: a revisão das decisões de segurança.]
- [PREENCHER: o roteiro e a narração do vídeo.]
