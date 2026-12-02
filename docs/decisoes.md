# Registro de decisões

Formato ADR curto: contexto, decisão, alternativas consideradas e consequências.

---

## ADR-01: O agente só vê o esquema, nunca os dados

**Contexto.** Para propor uma consulta, o agente precisa saber quais fontes e campos existem. Mandar dados de exemplo melhoraria as sugestões, mas os dados do ERP são sensíveis (crédito, comissão, documentos) e variam por permissão.

**Decisão.** O agente recebe apenas `visibleSchema(user)`: as fontes, campos e relacionamentos que a pessoa pode ver. Campos restritos chegam somente como _nome de negócio_ (sem tipo, sem nome técnico, sem valores), para que o agente consiga explicar "você não tem acesso a Limite de crédito". A requisição não leva nem a identidade da pessoa. Um teste garante que a requisição não contém dados.

**Alternativas.** (a) Enviar o esquema completo e filtrar a resposta: o modelo já teria visto o que não deveria. (b) Enviar amostras de dados: risco de vazamento e de o modelo "inventar" a partir de exemplos. (c) Esconder totalmente os campos restritos: o agente não conseguiria explicar o bloqueio e a pessoa ficaria sem entender por que o pedido "não funcionou".

**Consequências.** Propostas não podem se apoiar em valores reais (ex.: sugerir "UF = SP" por ser o mais comum). Em troca, a garantia de privacidade é estrutural, independe do comportamento do modelo e é testável.

---

## ADR-02: Consultas são sempre somente leitura

**Contexto.** A plataforma tem telas que alteram dados. Um assistente conversacional é um vetor natural para pedidos como "apaga os cancelados".

**Decisão.** O agente devolve uma _proposta de blocos_, não SQL nem comandos. O SQL é gerado pelo sistema a partir dos blocos (`queryToSql`) e validado por `assertReadOnlySql`: uma única instrução, começando por `SELECT`, sem `INSERT/UPDATE/DELETE/DROP/ALTER/…` fora de literais. Valores digitados são escapados. Pedidos de escrita ou de permissão são recusados com explicação e auditados.

**Alternativas.** Deixar o modelo gerar SQL e só filtrar palavras proibidas: frágil (injeção via literais, comentários, variações). Permitir escritas com confirmação: fora do propósito da funcionalidade e com risco alto.

**Consequências.** A recusa no agente é uma camada de experiência (explicar o limite). A garantia real está no desenho: não existe caminho de escrita. Em produção, o recurso usaria também um usuário de banco somente leitura.

---

## ADR-03: SQL escondido por padrão

**Contexto.** O SQL é útil para a consultora depurar, mas para a analista é ruído e intimidação.

**Decisão.** A aba "Ver SQL (somente leitura)" só aparece para quem tem `canSeeSql` (a consultora). As demais pessoas veem uma explicação: o SQL é gerado automaticamente e é sempre de leitura.

**Alternativas.** Mostrar para todos (polui e confunde). Não mostrar para ninguém (tira da consultora uma ferramenta de diagnóstico e reduz a transparência).

**Consequências.** A camada de negócio vira a interface principal. A transparência técnica continua disponível para quem precisa.

---

## ADR-04: "Nova versão" e "nova consulta" como padrão

**Contexto.** Uma consulta pode ser usada por vários relatórios. A tela atual mostra "Locais dependentes desta consulta", sinal de que editar pode quebrar outros relatórios.

**Decisão.**

- Ao editar um relatório existente, o padrão é **salvar como nova versão**: a anterior fica no histórico e pode ser restaurada.
- Se a consulta é compartilhada, a análise de impacto lista os afetados e o padrão recomendado é **salvar como nova consulta**, sem afetar os outros.
- **Sobrescrever** exige permissão (`canOverwrite`) e confirmação digitando o nome do relatório.
- Quem não pode editar um relatório (ex.: Ana diante de um relatório da Júlia) só pode salvar uma cópia pessoal.
- Restaurar uma versão cria uma versão nova; nada é apagado.
- Toda ação de salvar pode ser desfeita por 10 segundos.

**Alternativas.** Sobrescrever por padrão (comportamento atual, arriscado). Sempre criar uma consulta nova (gera duplicação e impede correções legítimas em consultas compartilhadas).

**Consequências.** Pode haver consultas quase iguais com o tempo. Em produção, isso pediria uma rotina de consolidação conduzida por consultores. O risco de "meu relatório mudou sozinho" cai para perto de zero.

---

## ADR-05: Cor própria para conteúdo da IA

**Contexto.** A pessoa precisa saber, olhando a proposta, o que veio da IA e ainda não foi revisado, o que ela mesma definiu e o que está bloqueado.

**Decisão.** Um token dedicado (`--color-ai`, violeta escuro) com tratamento consistente: faixa lateral de 3 px, fundo suave e um selo quadrado **IA** (componente `AiMark`) em tudo que é sugestão pendente, inclusive as mensagens do agente. Optei pelo selo em vez de um ícone de "brilho" (✨): é direto, não depende de metáfora e não deixa a interface com cara de produto genérico de IA. Ao aceitar, o bloco perde o destaque. Baixa confiança usa a cor de atenção com o selo "Revisar". Bloqueado usa `--color-locked` com cadeado. A informação nunca depende só da cor: há ícone, texto e rótulo para leitores de tela.

**Alternativas.** Usar a cor primária (confunde com ações da pessoa). Só um ícone (pouco perceptível em listas longas).

**Consequências.** A cor da IA fica reservada e não pode ser usada para outros fins no produto.

---

## ADR-06: Agente simulado e determinístico em vez de LLM real

**Contexto.** O desafio pede um protótipo sem back-end real. Um LLM exigiria chave de API, custo e respostas não determinísticas, o que torna a demonstração e os testes instáveis.

**Decisão.** `createMockAgent()` implementa a interface `AgentProvider` com reconhecimento de intenção por palavras-chave em português (sem acento, sem diferenciar maiúsculas), latência simulada de 600 a 1400 ms e falha sob demanda ("Simular falha do agente"). O contrato JSON está documentado em [contrato-do-agente.md](contrato-do-agente.md) e serve de esquema para saída estruturada.

**Alternativas.** Integrar um LLM real com chave do avaliador (fricção e custo). Respostas fixas sem interpretação (não demonstraria refinamento, ambiguidade nem bloqueio).

**Consequências.** O agente entende um vocabulário limitado (8 roteiros mais refinamentos). Fora disso, responde com "não entendi" e sugestões. Toda a parte de segurança (esquema visível, barreira final, validação do SQL) já está no lugar e vale igual para um LLM real.

---

## ADR-07: A falha simulada vale para uma chamada

**Contexto.** O botão de falha serve para demonstrar o estado de erro e a recuperação.

**Decisão.** O botão "arma" uma falha para a próxima chamada. "Tentar novamente" funciona em seguida. O rascunho nunca é alterado por uma falha.

**Alternativas.** Um interruptor liga/desliga (exigiria desligar antes de tentar de novo, o que confunde na demonstração). Falha aleatória (deixaria a demonstração imprevisível).

**Consequências.** Demonstração previsível. Em produção, a política de novas tentativas seria do cliente HTTP.

---

## ADR-08: Filtro bloqueado impede a prévia

**Contexto.** Se a pessoa pede "clientes com limite acima de 50 mil" sem acesso ao limite, ignorar o filtro bloqueado mostraria _todos_ os clientes como se fossem a resposta.

**Decisão.** Campos bloqueados ficam de fora da prévia com aviso. **Filtros** bloqueados impedem a prévia, com a mensagem "remova o filtro bloqueado ou solicite acesso". Blocos bloqueados nunca são salvos: salvar fica impedido até a pessoa removê-los.

**Consequências.** Mais fricção nesse caso, mas nenhuma resposta enganosa.

---

## ADR-09: Identidade visual da Areco

**Contexto.** O protótipo responde a um desafio do processo seletivo da própria Areco. Para ser avaliado como evolução do produto, e não como um produto à parte, precisa ter a cara da marca.

**Decisão.** Usar o ícone da Areco (variante original sobre fundo claro e uma variante clara sobre o menu escuro, mudando só o gradiente do traço principal, sem alterar a geometria) e a paleta do site: azul-petróleo `#1C272F` e ardósia `#4A576B` na navegação, laranja ferrugem `#B44E26` (hover `#9A4220`) como cor de ação principal, cinzas do logo em textos secundários sobre o escuro. O nome do produto em texto continua "Relatórios"; um aviso discreto deixa claro que é um protótipo não oficial.

Conflitos resolvidos:

- **IA × ação:** a cor da IA continua violeta (`#5B33B6`, ADR-05), longe do laranja em matiz. Nada da IA usa laranja.
- **Aviso × ação:** o aviso saiu do âmbar e virou amarelo-ocre (`#946200` em texto e selo, `#B7791F` só em bordas e ícones, fundo `#FFF7DB`). O selo "Revisar" fica claramente diferente de um botão primário.
- **Perigo × ação:** vermelho frio `#C62828`, distinto do ferrugem.
- **Informação × ação:** um tom próprio azul-aço (`#2E5E86`) para banners e selos informativos ("Publicado", "Pergunta"), para que o laranja apareça só onde há ação.

**Consequências.** Todos os pares de texto passam AA (ver relatório, seção 14). A marca só contextualiza a proposta; os dados continuam fictícios.

---

## ADR-10: Movimento que explica a mudança

**Contexto.** Numa proposta em blocos, a pessoa precisa perceber o que a IA acabou de mudar e o que ela mesma decidiu. Mudanças instantâneas passam despercebidas; animações longas ou decorativas atrasam o trabalho e cansam.

**Decisão.** Animar só os momentos em que algo muda de estado, sempre de forma discreta:

- blocos de uma proposta nova entram um a um (40 ms entre eles, no máximo ~500 ms); em refinamentos, só os novos;
- blocos **Novo** e **Alterado** acendem um brilho uma vez (~900 ms, só cor); removidos saem com fade e colapso de altura;
- aceitar um bloco transiciona do roxo de "sugestão" para o neutro de "aceito" (~180 ms) com uma confirmação breve do selo; o aceite em lote acontece em sequência rápida;
- a prévia recalculada entra com fade (sem deslize, para a tabela não "dançar"), mostra "Atualizada agora" por ~2 s e acende os totais que mudaram;
- o assistente "digitando" com três pontos; gaveta, diálogos, toasts, abas e troca de tela com entradas e saídas curtas.

Regras: tokens `--duration-fast` (120 ms), `--duration-base` (180 ms), `--duration-slow` (240 ms) e `--ease-standard` (`cubic-bezier(0.2, 0, 0, 1)`); nada acima de 400 ms além dos brilhos de cor; só CSS, sem biblioteca; nenhuma animação bloqueia clique ou teclado. Com `prefers-reduced-motion: reduce`, as durações vão a zero e nada se move (verificado por teste).

**Alternativas.** Sem animação (mudanças passam despercebidas, principalmente no refinamento). Biblioteca de animação (peso e dependência para efeitos que o CSS resolve).

**Consequências.** O movimento vira parte da explicação: a pessoa vê _onde_ a IA mexeu. Exige cuidado para novos componentes usarem os tokens, e não durações soltas.
