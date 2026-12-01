# Relatório de implementação

## 1. Resumo

Protótipo funcional de **"Relatório por conversa, com prévia verificável"** em React 19 + TypeScript estrito + Tailwind v4, sem back-end e com dados 100% fictícios ("Distribuidora Horizonte Ltda.").

- A pessoa descreve o relatório. Um **agente simulado e determinístico** propõe a consulta em blocos de negócio, cada um com motivo e grau de confiança. A pessoa aceita, edita ou remove cada bloco (inclusive sem IA, por um editor manual que só lista campos permitidos) e vê uma **prévia** com totais.
- **Segurança no desenho:** o agente recebe só o esquema permitido à persona, nunca dados. Campos restritos viram blocos bloqueados, com "Solicitar acesso". O SQL é sempre um `SELECT` validado. Salvar, sobrescrever e publicar são decisões humanas, com análise de impacto, confirmação forte, Desfazer e auditoria.
- **Três personas** (Ana, Carlos, Júlia) demonstram permissões diferentes. Há histórico de versões com restauração, painel de auditoria filtrável e página de design system.
- **Qualidade:** 99 testes passando; build sem erros nem avisos de TypeScript; lint (oxlint) sem avisos; contraste AA verificado nos pares de cor principais.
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
    ├── App.test.tsx               integração: lista, busca vazia, caminho feliz, salvar+desfazer, descarte
    ├── test/setup.ts              jest-dom + cleanup
    ├── design-system/
    │   ├── tokens.css             cores semânticas, tipografia, espaçamento 4px, raios, sombras
    │   ├── index.ts               exportações públicas
    │   └── components/
    │       ├── Button.tsx         variantes (primary/secondary/ghost/danger/ai), loading, disabledReason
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
    │   ├── builder.ts             reducer do construtor (conversa, rascunho, diff, histórico)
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
| Uso de IA                 | ✅  | Seção no README + `docs/uso-de-ia.md` com `[PREENCHER]`                                                                                                                                                                                                                                    |
| Testes                    | ✅  | 99 testes em 11 arquivos                                                                                                                                                                                                                                                                   |

## 6. Resultado dos testes e do build

```
npm test
 Test Files  11 passed (11)
      Tests  99 passed (99)
   Duration  ~16s

npm run build   (tsc -b && vite build)
✓ 2258 modules transformed.
dist/index.html                   0.49 kB │ gzip:   0.33 kB
dist/assets/index-*.css          26.89 kB │ gzip:   6.26 kB
dist/assets/index-*.js          386.00 kB │ gzip: 119.34 kB
✓ built in ~0.9s          (0 erros, 0 avisos de TypeScript)

npm run lint    (oxlint)  → sem avisos
npx prettier --check .    → todos os arquivos formatados
```

Distribuição: permissões 23 · SQL 6 · execução 8 · impacto 4 · dados 6 · agente 29 · operações/reducer 8 · Toast 2 · revisão 5 · confirmação 2 · integração 6. Os volumes exatos dos dados fictícios são conferidos em `fixtures.test.ts`.

## 7. Roteiro do vídeo (até 10 min)

| Minuto     | O que mostrar                                                                                                                                                                                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0:00–1:00  | O problema: o fluxo atual (árvore → lista enorme → designer → gerador com ~10 abas → SQL com joins → teste de impressão). Para quem e por que importa. A proposta em uma frase.                                                                                                                        |
| 1:00–1:45  | Lista como Ana: busca, badges, "Compartilhada com 2 outros relatórios", estado vazio. Seletor de persona (modo demonstração).                                                                                                                                                                          |
| 1:45–3:30  | **Caminho feliz:** "Pedidos em aberto por cliente com entrega este mês". Skeleton; blocos roxos; passar o mouse no ⓘ (motivo + confiança); o bloco "Revisar"; prévia com 22 linhas e totais. Aceitar sugestões de alta confiança. Editar um bloco manualmente (o seletor só mostra campos permitidos). |
| 3:30–4:15  | **Refinamento:** "agrupa por UF também" (selo Novo); "muda para o mês passado" (Alterado). Remover um bloco e Desfazer.                                                                                                                                                                                |
| 4:15–5:15  | **Revisar e salvar:** resumo em linguagem natural, gate de baixa confiança ("Revisei e aceito"), publicar desabilitado com motivo. Salvar e mostrar o Desfazer.                                                                                                                                        |
| 5:15–6:30  | **Segurança:** "vendas por vendedor com comissão" (bloqueado + Solicitar acesso); "clientes com limite acima de 50 mil" (a prévia se recusa a rodar sem o filtro); trocar para Carlos e ver os blocos liberados. "apaga os pedidos cancelados" e "me dá permissão" (recusas).                          |
| 6:30–7:00  | **Ambiguidade e erro:** "relatório de vendas" (pergunta com opções). Simular falha → Tentar novamente, sem perder nada.                                                                                                                                                                                |
| 7:00–8:15  | **Impacto e versões** como Carlos: abrir "Carteira de Pedidos", "só os faturados", revisão com análise de impacto (nova consulta recomendada), tentar sobrescrever (digitar o nome). Histórico → restaurar versão.                                                                                     |
| 8:15–9:00  | **Júlia:** ver o SQL somente leitura. **Auditoria** filtrada por pessoa e tipo; ações da Júlia em destaque.                                                                                                                                                                                            |
| 9:00–9:40  | **Design system:** tokens, cor da IA, chips em todos os estados; reduzir a janela e mostrar as abas no celular.                                                                                                                                                                                        |
| 9:40–10:00 | Divisão Pessoa × IA (tabela do README), métricas de sucesso e próximos passos.                                                                                                                                                                                                                         |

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
- **Bundle de 386 kB** (119 kB gzip), sem divisão de código.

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

Mais o commit que adiciona este relatório. Nenhum repositório remoto foi criado e nada foi enviado: o push fica com você.
