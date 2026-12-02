# Relatório de implementação

## 1. Resumo

Protótipo funcional de **"Relatório por conversa, com prévia verificável"** em React 19 + TypeScript estrito + Tailwind v4, sem back-end e com dados 100% fictícios ("Distribuidora Horizonte Ltda.").

- A pessoa descreve o relatório. Um **agente simulado e determinístico** propõe a consulta em blocos de negócio, cada um com motivo e grau de confiança. A pessoa aceita, edita ou remove cada bloco (inclusive sem IA, por um editor manual que só lista campos permitidos) e vê uma **prévia** com totais.
- **Segurança no desenho:** o agente recebe só o esquema permitido à persona, nunca dados. Campos restritos viram blocos bloqueados, com "Solicitar acesso". O SQL é sempre um `SELECT` validado. Salvar, sobrescrever e publicar são decisões humanas, com análise de impacto, confirmação forte, Desfazer e auditoria.
- **Três personas** (Ana, Carlos, Júlia) demonstram permissões diferentes. Há histórico de versões com restauração, painel de auditoria filtrável e página de design system.
- **Qualidade:** 116 testes passando; build sem erros nem avisos de TypeScript; lint (oxlint) sem avisos; contraste AA verificado nos pares de cor principais.
- **Documentação:** README, discovery, decisões (8 ADRs), contrato JSON do agente e template de uso de IA.

## 2. Ambiente (versões efetivamente instaladas)

| Item                             | Versão                                        |
| -------------------------------- | --------------------------------------------- |
| Node                             | 26.13.0                                       |
| npm                              | 10.8.1                                        |
| React / React DOM                | 19.3.1                                        |
| Vite                             | 8.4.0 (create-vite 9.4.0)                     |
| Tailwind CSS / @tailwindcss/vite | 4.3.5 (v4, configurado via plugin e `@theme`) |
| TypeScript                       | 7.0.2                                         |
| Vitest                           | 5.1.2                                         |
| @testing-library/react           | 16.3.3 (+ jest-dom 8.0.0, user-event 14.6.13) |
| jsdom                            | 31.0.1                                        |
| lucide-react                     | 1.85.0                                        |
| clsx                             | 2.1.1                                         |
| oxlint                           | 1.96.0                                        |
| Prettier                         | 3.10.1                                        |

## 3. Comandos executados e erros encontrados

```bash
npm create vite@latest . -- --template react-ts --no-interactive
npm install
npm install -D tailwindcss @tailwindcss/vite
npm install lucide-react clsx
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom prettier
git init
git config core.autocrlf false          # evita avisos LF/CRLF no Windows
# a cada etapa:
npx prettier --write . && npx tsc -b && npm run lint && npx vitest run && npm run build && git commit
```

Verificação visual: `vite preview` + capturas de tela com o Chrome local em modo headless (via `puppeteer-core`, instalado **fora** do projeto, no diretório temporário), em 1440×900 e 390×844.

| Problema                                                                                                                   | Solução                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `npm create vite` abre um prompt interativo.                                                                               | Flag `--no-interactive`.                                                                                                     |
| O template atual do Vite usa **oxlint** em vez de ESLint.                                                                  | Mantive o oxlint (ver item 8). Não instalei `eslint-config-prettier`, que não teria efeito.                                  |
| Heredocs do Git Bash falhavam com certos conteúdos.                                                                        | Arquivos escritos diretamente pelo editor do Claude Code.                                                                    |
| Um script de substituição inseriu uma quebra de linha literal no lugar de `'\n'` em `queryToSql.ts` (erro de sintaxe).     | Corrigido à mão; a checagem de tipos acusou na hora.                                                                         |
| A validação do SQL tratava `--` **dentro de um texto** como comentário, e um valor malicioso no filtro quebrava a análise. | Troquei a regex por um scanner caractere a caractere que respeita literais e colchetes. Há teste com `x'; DROP TABLE …; --`. |
| O planejador de ligações não combinava Pedidos + Produtos (sem relação direta).                                            | Passou a usar uma fonte intermediária como base (Itens).                                                                     |
| `erasableSyntaxOnly` (TS 7) proíbe propriedades declaradas no construtor.                                                  | Campo declarado explicitamente.                                                                                              |
| Avisos do lint: ref acessada durante o render; arquivos exportando componentes e não componentes.                          | Ref atualizada em `useLayoutEffect`; contexto do toast, tons e store separados em arquivos próprios.                         |
| O `Button` trocava de estrutura no DOM ao habilitar (tooltip só quando desabilitado), remontando o elemento.               | O tooltip passou a envolver sempre o botão (vazio quando não há motivo).                                                     |
| **Desfazer não funcionava:** o callback do toast guardava uma versão antiga do estado (closure).                           | O `AppProvider` lê o estado mais recente por ref. Coberto por teste de integração.                                           |
| **Layout:** a página inteira rolava em vez de cada área do construtor. Visto na captura de tela, não nos testes.           | Shell com `h-dvh`, `main` com rolagem própria e grade com `grid-rows-[minmax(0,1fr)]`.                                       |
| Esc num diálogo aninhado (confirmação dentro da revisão) fechava os dois.                                                  | Pilha de diálogos: só o do topo responde a Esc e prende o foco.                                                              |
| Eu tentei rodar `git checkout -- .` por engano (teria descartado trabalho ainda não commitado).                            | O classificador de permissões bloqueou. Nenhum arquivo foi afetado e conferi com `git status`.                               |

## 4. Árvore de arquivos

```
.
├── README.md                      visão geral, Pessoa × IA, como rodar, roteiro de demo
├── RELATORIO_IMPLEMENTACAO.md     este relatório
├── docs/
│   ├── discovery.md               personas, fluxo atual, referências, hipótese, métricas, riscos
│   ├── decisoes.md                8 ADRs
│   ├── contrato-do-agente.md      formato JSON de requisição/resposta e como trocar por LLM real
│   └── uso-de-ia.md               template para o candidato preencher
├── index.html                     lang="pt-BR", título
├── vite.config.ts                 plugins React + Tailwind; config do Vitest (jsdom)
├── package.json                   scripts dev/build/preview/lint/test/format
├── tsconfig*.json                 strict: true
├── .prettierrc / .prettierignore / .oxlintrc.json / .gitignore
├── public/favicon.svg             ícone genérico (sem marca)
└── src/
    ├── main.tsx / index.css       entrada; importa Tailwind e tokens; foco visível global
    ├── App.tsx                    shell: navegação, persona, controles de demo, confirmação de descarte
    ├── App.test.tsx               integração: lista, busca vazia, caminho feliz, salvar+desfazer, descarte, nome
    ├── test/setup.ts              jest-dom + cleanup
    ├── design-system/
    │   ├── tokens.css             cores semânticas, tipografia, espaçamento 4px, raios, sombras
    │   ├── index.ts               exportações públicas
    │   └── components/
    │       ├── Button.tsx         variantes (primary/secondary/ghost/danger/ai), loading, disabledReason, wrap
    │       ├── IconButton.tsx     botão só com ícone, nome acessível obrigatório
    │       ├── Input.tsx          Input, Textarea, Select, Checkbox
    │       ├── Field.tsx          rótulo + dica + erro ligados por id/aria-describedby
    │       ├── Badge.tsx / tones.ts  selos por tom
    │       ├── Banner.tsx         avisos (info/ai/warning/danger/success/locked)
    │       ├── Card.tsx           Card e CardHeader
    │       ├── Chip.tsx           chip de bloco: ai / ai-accepted / user / locked + destaque de diff
    │       ├── Dialog.tsx         modal/drawer com foco preso, Esc, retorno de foco, pilha
    │       ├── Toast.tsx / toast-context.ts  toasts com aria-live e ação Desfazer (10 s, pausa no hover)
    │       ├── Toast.test.tsx     Desfazer e expiração
    │       ├── Tooltip.tsx        mouse + foco, Esc, aria-describedby
    │       ├── Tabs.tsx           abas WAI-ARIA com setas/Home/End
    │       ├── Table.tsx          tabela com legenda, cabeçalho fixo e rodapé de totais
    │       ├── Skeleton.tsx / States.tsx  carregando, vazio, erro
    │       └── cx.ts              utilitário de classes
    ├── domain/                    lógica pura, sem React
    │   ├── types.ts               Schema, Field, Block, QueryDraft, Report, Version, AuditEvent…
    │   ├── schema.ts              esquema fictício (nome técnico + nome de negócio + relacionamentos)
    │   ├── permissions.ts         personas, papéis, canSeeField, canPublish, canOverwrite, visibleSchema
    │   ├── draft.ts               construção de blocos, diff entre propostas, descrições em português
    │   ├── joins.ts               escolha da fonte base e caminho de ligação (N:1)
    │   ├── runQuery.ts            executa o rascunho em memória (filtros, agrupamento, ordenação, limite, totais)
    │   ├── queryToSql.ts          SQL somente leitura + validação
    │   ├── impact.ts              relatórios que dependem de cada consulta
    │   ├── dates.ts / format.ts   períodos relativos a 01/12/2026; formatação pt-BR
    │   └── *.test.ts              permissões, SQL, execução, impacto
    ├── agent/
    │   ├── types.ts               contrato AgentProvider / AgentRequest / AgentResponse
    │   ├── vocabulary.ts          vocabulário de negócio → campos, períodos, valores
    │   ├── scenarios.ts           roteiros, refinamentos, recusas, ambiguidade
    │   ├── mockAgent.ts           latência, falha simulada, barreira de esquema, diff
    │   └── mockAgent.test.ts      todos os roteiros + garantias de segurança
    ├── data/
    │   ├── random.ts              PRNG com semente
    │   ├── fixtures.ts            300 pedidos, ~900 itens, 40 clientes, 60 produtos, 8 vendedores, 16 relatórios
    │   └── fixtures.test.ts       volumes, datas, máscara de documento, consultas válidas
    ├── state/
    │   ├── store.ts               reducer global (persona, dados, auditoria, pilha de desfazer) + useApp
    │   ├── AppProvider.tsx        provider com commit/undo/log
    │   ├── operations.ts          criar, versionar (fork/overwrite), publicar, restaurar
    │   ├── builder.ts             reducer do construtor (conversa, rascunho, diff, histórico, nome)
    │   ├── builder.test.ts        nome sugerido × nome definido pela pessoa
    │   ├── audit.ts               rótulos e criação de eventos
    │   └── operations.test.ts     operações + desfazer
    └── features/
        ├── report-list/           lista com busca, módulo, badges e uso compartilhado
        ├── report-builder/        BuilderProvider, tela em 3 áreas, conversa, proposta, chip, editor, prévia
        ├── report-review/         ReviewPanel (testável), ReviewDialog, confirmação de sobrescrita, versões
        ├── audit-log/             auditoria filtrável
        ├── user-switcher/         persona e "Simular falha do agente"
        └── design-system-page/    tokens e componentes com estados
```

## 5. Checklist do desafio

| Item                      |     | Onde                                                                                                                                                                                                                                                                                       |
| ------------------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Caminho feliz             | ✅  | `features/report-builder/*`, `features/report-review/ReviewDialog.tsx`; teste em `App.test.tsx`                                                                                                                                                                                            |
| Estado vazio              | ✅  | Busca sem resultado (`ReportList.tsx`), conversa e proposta vazias, prévia vazia com sugestão de filtro a remover (`PreviewPanel.tsx`), auditoria sem resultado                                                                                                                            |
| Carregando                | ✅  | Skeleton do agente pensando (`ChatPanel.tsx`), skeleton da prévia (`usePreview.ts`, `PreviewPanel.tsx`)                                                                                                                                                                                    |
| Erro                      | ✅  | Falha do agente com "Tentar novamente" sem perder edições (`BuilderProvider.tsx`); erro da prévia (fontes incompatíveis, filtro bloqueado); "não entendi" com sugestões                                                                                                                    |
| Confirmação               | ✅  | Sobrescrita digitando o nome (`OverwriteConfirmDialog.tsx`), restauração de versão, descarte de rascunho (`App.tsx`)                                                                                                                                                                       |
| Desfazer                  | ✅  | Salvar/publicar/sobrescrever/restaurar (`state/store.ts`, `AppProvider.tsx`), remoção de bloco e proposta substituída (`BuilderProvider.tsx`)                                                                                                                                              |
| Permissões por persona    | ✅  | `domain/permissions.ts` + testes; lista, revisão, SQL e editor manual respeitam                                                                                                                                                                                                            |
| Campo bloqueado           | ✅  | `agent/scenarios.ts` (`ProposalBuilder`), `mockAgent.ts` (`enforceVisibleSchema`), `draft.ts` (`lockForUser`), chip com "Solicitar acesso"                                                                                                                                                 |
| Auditoria                 | ✅  | `state/audit.ts`, `features/audit-log/AuditLog.tsx` (15 tipos de evento; Júlia em destaque)                                                                                                                                                                                                |
| Análise de impacto        | ✅  | `domain/impact.ts`; aviso no construtor; seção na revisão com "nova consulta" recomendada                                                                                                                                                                                                  |
| Versões e restauração     | ✅  | `state/operations.ts`, `features/report-review/VersionHistoryDialog.tsx`                                                                                                                                                                                                                   |
| Agente: ambiguidade       | ✅  | `scenarios.ts` (`ambiguity`), opções clicáveis no chat                                                                                                                                                                                                                                     |
| Refinamento com diff      | ✅  | `scenarios.ts` (`refine`), `draft.ts` (`diffDrafts`), selos Novo/Alterado/Removido                                                                                                                                                                                                         |
| Recusa de ação perigosa   | ✅  | `scenarios.ts` (`detectDanger`/`refusal`), auditada                                                                                                                                                                                                                                        |
| Tokens                    | ✅  | `design-system/tokens.css` (`@theme`, paleta padrão do Tailwind zerada)                                                                                                                                                                                                                    |
| Componentes reutilizáveis | ✅  | `design-system/components/*`, página "Design system"                                                                                                                                                                                                                                       |
| Acessibilidade            | ✅  | Foco visível, link "Pular para o conteúdo", `role="log"`/`aria-live` no chat, toasts `aria-live`, labels em todos os campos, Dialog com foco preso e Esc, abas com setas, contraste AA verificado (texto secundário 6,7:1; IA 6,3:1; atenção 5,8:1). ⚠️ Sem teste com leitor de tela real. |
| Responsivo                | ✅  | Abaixo de 1024 px as 3 áreas viram abas (`BuilderScreen.tsx`); verificado em 390 px                                                                                                                                                                                                        |
| README                    | ✅  | `README.md` (com `[LINK DO VÍDEO]`)                                                                                                                                                                                                                                                        |
| Discovery                 | ✅  | `docs/discovery.md`                                                                                                                                                                                                                                                                        |
| Decisões                  | ✅  | `docs/decisoes.md` (8 ADRs)                                                                                                                                                                                                                                                                |
| Uso de IA                 | ✅  | Seção no README + `docs/uso-de-ia.md`, preenchidos (ver item 12)                                                                                                                                                                                                                           |
| Testes                    | ✅  | 116 testes em 15 arquivos                                                                                                                                                                                                                                                                  |

## 6. Resultado dos testes e do build

```
npm test
 Test Files  15 passed (15)
      Tests  116 passed (116)
   Duration  ~16s

npm run build   (tsc -b && vite build)
✓ 2258 modules transformed.
dist/index.html                   0.49 kB │ gzip:   0.33 kB
dist/assets/index-*.css          44.82 kB │ gzip:   8.96 kB
dist/assets/index-*.js          408.72 kB │ gzip: 126.21 kB
✓ built in ~0.9s          (0 erros, 0 avisos de TypeScript)

npm run lint    (oxlint)  → sem avisos
npx prettier --check .    → todos os arquivos formatados
```

Distribuição: permissões 23 · SQL 6 · execução 8 · impacto 4 · dados 6 · agente 29 · operações/reducer 8 · nome no construtor 5 · título editável 2 · Toast 3 · Select 4 · movimento 3 · revisão 5 · confirmação 2 · integração 8. Os volumes exatos dos dados fictícios são conferidos em `fixtures.test.ts`.

## 7. Roteiro do vídeo (até 10 min)

Versão enxuta para a gravação. O roteiro de demonstração completo, passo a passo, continua no README.

| Minuto     | O que mostrar                                                                                                                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–1:00  | O problema: fluxo atual (lista enorme → designer → gerador com ~10 abas → SQL com joins → teste de impressão). Para quem e por que importa. A proposta em uma frase.                     |
| 1:00–4:00  | Caminho feliz como Ana: exemplo "Pedidos em aberto…", blocos da IA com motivo e confiança, bloco "Revisar", prévia. Refinamento "agrupa por UF também" (Novo). Remover bloco e Desfazer. |
| 4:00–6:00  | Segurança: "vendas por vendedor com comissão" (bloqueado + Solicitar acesso); "apaga os pedidos cancelados" (recusa); trocar para Carlos e ver o bloqueio liberado.                      |
| 6:00–7:30  | Revisar e salvar como Carlos em "Carteira de Pedidos": gate de baixa confiança, análise de impacto, "nova consulta" recomendada, confirmação de sobrescrita.                             |
| 7:30–8:30  | Auditoria filtrada; SQL somente leitura como Júlia.                                                                                                                                      |
| 8:30–10:00 | Tabela Pessoa × IA, métricas de sucesso, o que ficou de fora e próximos passos.                                                                                                          |

## 8. Decisões tomadas por conta própria (divergências do prompt)

1. **oxlint em vez de ESLint:** o `create-vite` atual já vem com oxlint. Não troquei para não adicionar configuração sem ganho. Por isso não instalei `eslint-config-prettier`. O script `lint` roda `oxlint`.
2. **Versões mais novas do que o prompt presumia** (Vite 8, TypeScript 7, Vitest 5, Tailwind 4.3): são as instaladas pelo template. Tailwind ficou na v4, sem adaptação para v3.
3. **O agente recebe os nomes dos campos restritos.** O prompt diz que o agente nunca recebe campos fora de `visibleSchema(user)`, mas também que ele deve explicar o bloqueio ("Você não tem acesso a Limite de crédito"). Para conciliar, `visibleSchema` inclui `restricted: {id, label, sourceLabel}[]`, só com o nome de negócio, sem tipo, nome técnico ou dados. Os testes garantem que nenhum campo _utilizável_ fora do esquema é devolvido e que blocos bloqueados nunca são executados nem salvos.
4. **Vendas por vendedor para a Ana:** a fonte Vendedores é só do Carlos (pela regra das personas), mas o roteiro 3 espera que Ana consiga o relatório com a comissão bloqueada. Adicionei o campo "Vendedor" no próprio Pedido (comum em ERPs). Ana agrupa por ele; a comissão vem bloqueada.
5. **Permissões implícitas:** Carlos vê Comissão % (deduzido do roteiro 3); Documento (CNPJ/CPF) e Histórico financeiro ficaram só para a Júlia (o prompt não os lista para Ana ou Carlos).
6. **Filtro bloqueado impede a prévia** (em vez de ignorá-lo) e **blocos bloqueados impedem salvar**, para nunca mostrar ou salvar um resultado enganoso (ADR-08).
7. **Falha simulada vale para uma chamada** (o botão "arma" a falha), em vez de aleatória, para a demonstração ser previsível (ADR-07).
8. **"Quantidade" = contagem de valores distintos** (`COUNT(DISTINCT …)`), para não inflar a contagem de pedidos quando a base são itens.
9. **"Último trimestre" = os 3 meses completos antes do mês de referência** (set–nov/2026), marcado com confiança média, porque poderia ser lido como trimestre-calendário.
10. **`mode: 'new' | 'refine'` na resposta do agente:** não estava no prompt. Permite calcular o diff só em refinamentos e oferecer Desfazer quando uma proposta nova substitui a anterior.
11. **Restaurar versão altera a consulta** (com permissão e lista de afetados). Não ofereci "restaurar como nova consulta" para manter o fluxo simples.
12. **Trocar de persona reavalia os bloqueios do rascunho aberto** (Ana → Carlos libera o limite de crédito). É um comportamento só do modo demonstração.
13. **Extras não pedidos:** confirmação antes de descartar um rascunho não salvo; pausa do toast no hover/foco; arquivo `docs/contrato-do-agente.md`; arquivos adicionais de domínio e estado (`joins.ts`, `draft.ts`, `dates.ts`, `format.ts`, `operations.ts`, `builder.ts`, `AppProvider.tsx`, `agent/types.ts`, `agent/vocabulary.ts`) para manter funções pequenas e a lógica separada da UI.
14. **Página do design system como aba de navegação**, não como rota `/design-system` (o prompt pede para não usar roteador).
15. **Auditoria visível para todas as personas** no protótipo, com nota de que em produção o acesso seria restrito.

## 9. Limitações conhecidas e bugs em aberto

- **Estado só em memória:** recarregar a página volta aos dados iniciais.
- **Vocabulário do agente limitado** a regex em português. Frases fora dos roteiros caem em "não entendi". Há ambiguidades conhecidas: "remove os pedidos cancelados" _sem_ proposta aberta é recusado como escrita; _com_ proposta, vira filtro. Mudar a ordenação aparece no diff como "removido + novo" em vez de "alterado".
- **Desfazer em cadeia:** desfazer uma ação antiga também desfaz as que vieram depois dela.
- **Restaurar versão não tem a opção "como nova consulta"**: para consultas compartilhadas, exige permissão de sobrescrita.
- **Nome e descrição do relatório não são versionados**, só a consulta.
- **Não há validação de nomes duplicados** de relatório.
- **Acessibilidade:** verificada por estrutura (roles, labels, foco, teclado), por testes e por cálculo de contraste. **Não houve teste com leitor de tela real** (NVDA/VoiceOver).
- **Verificação visual** feita por capturas em 1440 px e 390 px no Chrome. Não testei Firefox nem Safari.
- **No jsdom**, o botão de navegação "Relatórios" tem nome acessível duplicado, porque o jsdom não aplica as classes responsivas que escondem um dos rótulos. Nos navegadores só um rótulo fica ativo por vez.
- **Datas relativas** usam a referência fixa de 01/12/2026, não a data real.
- **Bundle de 409 kB** (126 kB gzip), sem divisão de código, mais cerca de 160 kB de fontes IBM Plex (woff2, só o subconjunto latino).

## 10. Próximos passos (priorizados)

1. **Testes de usabilidade** com 5 analistas reais usando o roteiro: validar a hipótese antes de investir no LLM.
2. **LLM real com saída estruturada** (o contrato já está documentado), validação no servidor, limite de custo e registro do que foi enviado ao modelo.
3. **Conjunto de avaliação** com pedidos anonimizados e a consulta esperada, rodando a cada mudança de prompt ou modelo.
4. **Persistência e auditoria no servidor**, imutáveis, com usuário de banco somente leitura para os relatórios.
5. **Fluxo real de solicitação de acesso**, com aprovação do gestor e notificação aos donos de relatórios afetados por sobrescritas.
6. **Explicação de resultados** ("por que este cliente aparece?").
7. **Layout de impressão** com o mesmo padrão de proposta e revisão.
8. **Telemetria das métricas** do discovery.
9. **Teste com leitores de tela** e com Firefox e Safari.

## 11. Commits

```
13c21cb Preenche a seção Como usei IA no README e em docs/uso-de-ia.md
60bf3de Roteiro do vídeo enxuto (6 blocos) no relatório; roteiro completo segue no README
439406e Corrige botões de opção do chat que estouravam o balão: Button ganha modo wrap
0066450 Corrige nome do relatório: acompanha propostas novas sem sobrescrever nome editado pela pessoa
28d2841 Relatório final de implementação
06b94f9 Prevenção de erro: confirma antes de descartar rascunho; tooltips de ícone sem anúncio duplicado
d3bec23 Documentação: README, discovery, decisões (ADR), contrato do agente e template de uso de IA
aa9cc86 Ajusta rótulos de origem dos blocos (salvo, definido por você, sugerido pela IA)
c19764d Responsividade e acessibilidade: áreas com rolagem própria, abas no celular, pilha de diálogos e página do design system
ecd2844 Histórico de versões com restauração e painel de auditoria filtrável
aa7c310 Revisão e salvamento: gate de baixa confiança, análise de impacto, confirmação de sobrescrita e Desfazer
9bf950f Construtor: conversa com o agente, proposta em blocos editáveis, edição manual e prévia com dados fictícios
18c716c Lista de relatórios com busca e filtros, estado global, persona de demonstração e esqueleto da aplicação
e289fc1 Design system: separa contexto do toast e tons para eliminar avisos do lint
dbbf902 Design system: componentes acessíveis (botões, campos, chip, diálogo, toast, abas, tabela, estados)
0325021 Agente simulado: roteiros por intenção, refinamento com diff, recusas, bloqueios e testes
7498926 Domínio: esquema fictício, permissões, execução de consultas, SQL somente leitura, impacto e testes
50839b7 Configura projeto: Vite + React + TS, Tailwind v4, Vitest e tokens do design system
```

Mais o commit que adiciona a seção 12. Nenhum repositório remoto foi criado e nada foi enviado: o push fica com você.

## 12. Correções pós-revisão

Problemas encontrados na revisão do candidato (testando o fluxo no navegador e planejando a gravação), corrigidos depois da entrega inicial.

| #   | Correção                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Commit    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | **Nome do relatório preso à primeira sugestão.** `builder.ts` usava `state.name \|\| suggestedName`. Agora há `nameEditedByUser`: proposta nova (`mode: 'new'`) troca o nome só se a pessoa não o definiu; refinamento nunca troca; abrir um relatório existente ou salvar conta como nome definido; renomear é uma ação própria (`rename`); o Desfazer de "a nova proposta substituiu a anterior" restaura rascunho **e** nome (`restore_proposal`). 5 testes no reducer + 1 de integração.                                                    | `0066450` |
| 2   | **Botões de opção estourando o balão do chat.** Causa: `Button` com `whitespace-nowrap`/`shrink-0` e altura fixa. O `Button` ganhou a prop `wrap` (quebra de linha, `max-w-full`, altura mínima em vez de fixa), usada nas opções de `question`, `refusal` e `not_understood`. Os demais botões não mudam (altura separada do tamanho para não emitir `h-8` e `h-auto` juntos). Verificado com capturas antes/depois em 1440 e 390 px e medição automática (nenhum botão passa da área interna do balão); exemplo novo na página Design system. | `439406e` |
| 3   | **Roteiro do vídeo** reduzido de 17 passos para 6 blocos (seção 7). O roteiro completo continua no README.                                                                                                                                                                                                                                                                                                                                                                                                                                      | `60bf3de` |
| 4   | **Seção "Como usei IA"** preenchida no README e em `docs/uso-de-ia.md`, sem nenhum marcador de preenchimento restante.                                                                                                                                                                                                                                                                                                                                                                                                                          | `13c21cb` |

## 13. Revisão visual: menos "cara de IA", dropdowns e transições

Pedido do candidato após a revisão: remover travessões, deixar o front menos genérico, estilizar todos os dropdowns com animação de abrir e recolher, e suavizar a troca de telas.

| Mudança              | Detalhe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Commit                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Travessões removidos | Todos os travessões (U+2014) da interface, do código e da documentação. Cada frase foi reescrita pelo contexto: períodos nos nomes sugeridos vão para parênteses ("Pedidos em aberto por cliente (entrega este mês)"), apostos viram vírgula ou dois-pontos, explicações viram frases separadas. O valor vazio da prévia passou a ser "-".                                                                                                                                                                | `367d6b0`               |
| Identidade de ERP    | Barra lateral azul-marinho com marca, menu e "Ambiente de demonstração" (persona e falha simulada). No construtor ela **se recolhe sozinha** para um trilho de ícones (animação de largura) e pode ser expandida. IBM Plex Sans/Mono (via `@fontsource`, sem rede em tempo de execução), cantos de 2 a 8 px, sombras só em elementos flutuantes, tabelas com cabeçalho em versalete, selos quadrados, banners com barra lateral, sobretítulo nos cabeçalhos de página.                                    | `92538d8`               |
| Marca da IA          | O ícone ✨ (`Sparkles`) foi substituído pelo selo quadrado **IA** (`AiMark`) e por uma faixa lateral nos blocos e mensagens. A conversa virou um registro de trabalho (rótulos "Você"/"Assistente", tags "Recusado"/"Falha"/"Pergunta") em vez de balões de chat; as opções sugeridas são uma lista numerada. ADR-05 atualizado. Diverge da especificação original ("✨ ou Sparkles"), a pedido do candidato.                                                                                             | `92538d8`               |
| Dropdowns próprios   | Novo `Select` (padrão ARIA listbox) substitui o `<select>` nativo em todas as telas. A lista do `<select>` nativo não aceita estilo nem animação. Abre "desenrolando" do gatilho e recolhe ao fechar (abre para cima quando falta espaço), renderiza em portal (não é cortado por painéis com rolagem), opções com marca de selecionado e texto auxiliar, teclado completo (setas, Home, End, Enter, Espaço, Esc, Tab e busca pela primeira letra), Esc não fecha o diálogo que contém o campo. 4 testes. | `92538d8` + este commit |
| Transições           | Troca de tela com View Transitions API (a tela que sai desbota e sobe; a nova entra subindo); sem suporte, a tela nova entra com animação. Diálogos com entrada **e saída** animadas (gaveta desliza da direita, modal com escala sutil, fundo esmaece) via hook `usePresence`. Abas do construtor e da prévia entram com animação. Tudo respeita `prefers-reduced-motion`.                                                                                                                               | `92538d8`               |

Verificado com capturas em 1440 px e 390 px (lista, dropdown aberto, construtor com trilho recolhido, revisão, lista de persona, auditoria) sem erros no console.

Limitações desta rodada: o trilho recolhido não mostra o seletor de persona (o botão com a inicial expande o menu para trocar); a View Transitions API não existe em navegadores antigos, que usam a animação alternativa; não testei a nova lista com leitor de tela real.

## 14. Ajustes de toast, identidade visual, animações e refinamentos

O pedido chamava esta seção de "13", mas esse número já era usado pela revisão visual anterior; por isso ela é a 14.

### 14.1 Toast sobre o painel "Revisar e salvar" (`0b90315`)

Escolha: a opção mais simples que funciona em qualquer largura. Em 390 px a gaveta ocupa a tela toda, então nenhuma posição alternativa ficaria livre. Ao abrir qualquer diálogo, **toasts informativos são dispensados** e **toasts com Desfazer ficam suspensos**: invisíveis (`visibility: hidden`, sem receber clique), com o tempo e a barra pausados. Eles voltam ao fechar o diálogo, então o Desfazer não se perde. A pilha de diálogos virou um store observável (`dialogStack.ts`) usado pelo Dialog e pelo ToastProvider. Um teste de componente cobre dispensa, suspensão (30 s sem expirar) e retorno. Verificado no navegador em 1440 e 390 px, inclusive com teste de clique real no centro dos botões do rodapé.

### 14.2 Identidade visual da Areco (`fcfefd7`, ADR-09)

- Logo em `src/assets/logo-areco.svg` (original: favicon e página do design system) e `logo-areco-light.svg` (só o gradiente `paint2` trocado por `#FFFFFF → #D9DCDF`, geometria intacta), usado no menu expandido, recolhido e no celular, com `alt="Areco"`. O arquivo não estava na raiz do projeto; usei a cópia anexada à conversa, de conteúdo idêntico.
- Paleta: primário `#B44E26` (hover `#9A4220`, forte `#853E26`, suaves `#FBEFEA` e `#F3D9CE`), menu `#1C272F`, ardósia `#4A576B`, cinzas do logo. A IA continua violeta `#5B33B6`.
- Conflitos: o aviso virou amarelo-ocre (`#946200` em texto e no selo "Revisar"; `#B7791F` só em bordas, porque como texto dá 3,64:1). O perigo virou `#C62828`. Criei um tom **info** azul-aço `#2E5E86` para banners e selos informativos ("Publicado", "Pergunta"), para o laranja aparecer só onde há ação. O destaque sobre o menu escuro usa `#E2B65A` (o `#B7791F` daria 4,18:1).
- Aviso no menu: "Protótipo não oficial · desafio do processo seletivo", com ponto médio em vez de travessão, seguindo o pedido anterior de remover travessões. Linha de aviso no README.
- Todos os tokens passam a ser emitidos (`@theme static`). Antes, cores não usadas em utilitários não chegavam ao CSS e apareciam brancas na página do design system.

Contrastes recalculados (WCAG; texto normal exige 4,5:1):

| Par                                                       | Contraste |
| --------------------------------------------------------- | --------- |
| branco / primário `#B44E26`                               | 5,17:1    |
| branco / hover `#9A4220`                                  | 6,62:1    |
| primário / branco (links)                                 | 5,17:1    |
| primário / `#FBEFEA`                                      | 4,59:1    |
| `#853E26` / `#FBEFEA` (selo primário)                     | 6,87:1    |
| branco / menu `#1C272F`                                   | 15,21:1   |
| `#A9ACAF` / menu                                          | 6,67:1    |
| `#A9ACAF` / item ativo `#2B3944`                          | 5,20:1    |
| resumo da persona (branco a 85%) / menu                   | 11,38:1   |
| destaque `#E2B65A` / menu                                 | 8,02:1    |
| texto `#1C272F` / fundo `#EFF2F4`                         | 13,53:1   |
| secundário `#4B5969` / fundo                              | 6,37:1    |
| aviso `#946200` / branco (e branco / aviso, selo Revisar) | 5,24:1    |
| aviso / `#FFF7DB`                                         | 4,89:1    |
| perigo `#C62828` / branco                                 | 5,62:1    |
| perigo / `#FDECEC`                                        | 4,92:1    |
| info `#2E5E86` / branco                                   | 6,86:1    |
| info / `#EAF1F7`                                          | 6,02:1    |
| IA `#5B33B6` / `#F4F0FC`                                  | 7,22:1    |
| branco / IA                                               | 8,10:1    |
| sucesso / `#E8F3EC`                                       | 5,70:1    |
| branco / sucesso (selo Novo)                              | 6,48:1    |

### 14.3 Movimento (`18d7fc2`, ADR-10)

Tokens: `--duration-fast` 120 ms, `--duration-base` 180 ms, `--duration-slow` 240 ms, `--ease-standard` `cubic-bezier(0.2, 0, 0, 1)` e `--ease-exit`; as transições padrão do Tailwind também usam os tokens. Só CSS, sem biblioteca. Com `prefers-reduced-motion: reduce`, as durações vão a 0, o que é verificado por teste (`motion.test.ts`) e no Chrome com a preferência emulada: chip com duração de 0,00001 s e gaveta já posicionada após 50 ms.

- Blocos de proposta nova entram um a um (40 ms entre eles, teto de 460 ms); em refinamento, só os novos.
- Novo e Alterado: brilho único de ~900 ms (só cor) e selo mantido. Removidos saem do lugar com fade e colapso de altura (e continuam na lista "Removido no último ajuste").
- Aceitar: transição de 180 ms do tracejado roxo para o neutro e "pop" do selo; o aceite em lote acontece em sequência de 30 ms.
- Prévia: linhas entram só com fade; selo "Atualizada agora" por 2 s após um recálculo; totais alterados acendem e esmaecem (800 ms).
- Chat: três pontos "digitando" com `role="status"` "O assistente está montando a proposta"; skeleton na proposta enquanto a primeira chega.
- Gaveta desliza da direita (240 ms na entrada, 180 ms na saída); modais com fade e escala 0,98; toasts sobem e saem com fade, com barra de tempo linear e pausável; abas com fade curto.

### 14.4 Refinamentos de tela (`cbc0646`)

- **Barra compacta de revisão** fixa no topo da proposta: "0 de 10 revisados · 1 precisa de atenção · 1 bloqueado". A barra de progresso avança quando um bloco é aceito, editado ou removido. Os links rolam até o bloco e põem o foco na ação que resolve (Aceitar ou Solicitar acesso). Quando tudo está revisado, aparece "Tudo revisado" em verde. Ajuda e legenda ficam num ícone ⓘ e aparecem expandidas só na primeira proposta da sessão. A barra substitui os três banners.
- **Título editável**: lápis no hover e no foco, cursor de texto, sublinhado tracejado. Clique ou Enter edita, Enter salva (`rename`, mantém `nameEditedByUser`), Esc cancela.
- **Lista**: "Compartilhada" em cinza neutro; nomes na cor de texto (laranja no hover); linha inteira clicável com hover visível (o nome continua sendo um botão, para o teclado).
- **Auditoria**: sem o selo "Destaque" repetido; fundo informativo e uma estrela com `aria-label` "Ação de consultora de implantação"; eventos agrupados por dia ("Hoje", "Ontem", datas), com a coluna mostrando só a hora.
- **Menu**: resumo da persona com contraste de 11:1 e entrelinha maior; "Recolher menu" do tamanho dos outros itens.
- **Telas largas**: lista, auditoria e design system com até 1320 px.

### 14.5 Verificação final

- Capturas em 1920, 1440 e 390 px de lista, construtor com proposta, revisão, auditoria e design system, sem erros no console. Logo nítido no menu escuro e no favicon.
- **Deslocamento de layout (CLS)** medido com cliques reais do mouse: **0,045** (abaixo de 0,1, faixa "bom"). Encontrei e corrigi um salto: a barra lateral animava a largura ao recolher sozinha na entrada do construtor. Agora a largura só anima quando a pessoa alterna o menu; na navegação, a troca é coberta pelo crossfade da transição de tela. O restante vem do conteúdo da proposta chegando cerca de 1 s após o pedido.
- **Clone limpo**: `git clone` do repositório para uma pasta temporária, `npm install` (0 vulnerabilidades; fontes `@fontsource/ibm-plex-sans` e `@fontsource/ibm-plex-mono` no `package.json`), `npm run build` ok e 116 testes passando.

Limitações: não testei com leitor de tela real; o CLS de 0,045 foi medido num roteiro, não em uso real; o arquivo `src.zip`, que não faz parte do projeto, entrou por engano no commit `0066450` e ficou fora dos commits desta rodada.

## 15. Correções após nova revisão

| Correção                        | Detalhe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Commit      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Tooltip fora da janela          | O tooltip era `absolute` dentro do gatilho: perto das bordas (ex.: "Revisar e salvar" desabilitado) ficava acima da tela e era cortado por painéis com rolagem. Agora é renderizado em portal no `body` com `position: fixed`, mede gatilho e tooltip ao abrir, vira para o lado oposto quando não cabe e fica sempre a 8 px das bordas (`tooltipPosition.ts`, 8 testes). Verificado passando o mouse em 19 tooltips perto das bordas em 1440 e 390 px.                                                                                                                                           | `4801bca`   |
| Menu lateral recolhendo sozinho | Ao entrar no construtor, o menu se recolhia automaticamente e a tela inteira se deslocava para ocupar o espaço, o que incomodou na revisão. O recolhimento automático foi removido: o menu só muda quando a pessoa clica em "Recolher menu"/"Expandir menu", e a escolha vale para todas as telas. Isso substitui a decisão da seção 13 (menu que se recolhe sozinho no construtor).                                                                                                                                                                                                              | este commit |
| Texto e ícones embaçados        | Causa no navegador com GPU: elementos em camada composta perdem a suavização normal do texto. Havia 16 a 18 animações de entrada terminadas que continuavam "segurando" o elemento numa camada (`fill-mode: both`) e um `backdrop-blur` na barra de revisão. Entradas agora usam `fill-mode: backwards` (0 camadas presas após as animações, medido no Chrome) e o `backdrop-blur` saiu. Também subi tamanhos pequenos demais: selo "IA" de 9/10 px para 11 px, ícones das badges de 12 para 14 px, texto da ajuda da revisão de 12 para 13 px. Teste novo impede entradas com `both`/`forwards`. | este commit |
