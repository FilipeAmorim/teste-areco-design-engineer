import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { mockAgent } from '../../agent/mockAgent'
import { AgentError, type AgentProvider } from '../../agent/types'
import { useToast } from '../../design-system'
import {
  acceptAll,
  addBlock,
  createId,
  describeBlock,
  ensureSourceFor,
  findBlock,
  isDraftEmpty,
  lockForUser,
  pendingAiBlocks,
  removeBlock as removeFromDraft,
  replaceBlock,
} from '../../domain/draft'
import { fieldLabel, sourceLabel } from '../../domain/schema'
import type { Block, QueryDraft } from '../../domain/types'
import { builderReducer, initialBuilderState } from '../../state/builder'
import { findQuery, findReport, latestVersion } from '../../state/operations'
import { useApp } from '../../state/store'
import { BuilderContext, type BuilderApi } from './builderContext'

export function BuilderProvider({
  children,
  agent = mockAgent.agent,
}: {
  children: ReactNode
  agent?: AgentProvider & { failNext?: () => void }
}) {
  const { state: app, user, log } = useApp()
  const { toast } = useToast()
  const [state, dispatch] = useReducer(builderReducer, undefined, initialBuilderState)
  const [failArmed, setFailArmed] = useState(false)
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  })

  // Ao trocar de persona, os blocos são reavaliados: o que ela não pode ver fica bloqueado.
  useEffect(() => {
    dispatch({ type: 'relock', user })
  }, [user])

  const startNew = useCallback(() => dispatch({ type: 'new' }), [])

  const openReport = useCallback(
    (reportId: string) => {
      const report = findReport(app.data, reportId)
      const query = report && findQuery(app.data, report.queryId)
      if (!report || !query) return
      dispatch({
        type: 'open',
        reportId,
        draft: lockForUser(latestVersion(query).draft, user),
        name: report.name,
        description: report.description,
        module: report.module,
        createdWithAi: report.createdWithAi,
      })
    },
    [app.data, user],
  )

  const send = useCallback(
    async (prompt: string) => {
      const text = prompt.trim()
      if (!text || stateRef.current.status === 'thinking') return
      dispatch({ type: 'user_message', message: { id: createId('m'), role: 'user', text } })
      if (failArmed) {
        agent.failNext?.()
        setFailArmed(false)
      }
      const before = stateRef.current.draft
      const nameBefore = stateRef.current.name
      const nameEditedBefore = stateRef.current.nameEditedByUser
      try {
        const res = await mockAgent.propose(text, user, isDraftEmpty(before) ? null : before, agent)
        const id = createId('m')
        if (res.kind === 'proposal') {
          dispatch({
            type: 'agent_proposal',
            mode: res.mode,
            message: { id, role: 'agent', text: res.message, kind: 'proposal' },
            draft: res.draft,
            diff: res.diff ?? null,
            suggestedName: res.suggestedName,
          })
          log(
            'proposta_gerada',
            `Assistente ${res.mode === 'refine' ? 'ajustou a proposta' : 'propôs uma consulta'} para: "${text}".`,
          )
          if (res.blocked.length) {
            log(
              'campo_bloqueado',
              `Pedido envolveu campo sem acesso (${res.blocked.map((b) => b.label).join(', ')}). Blocos criados como bloqueados; nenhum acesso foi concedido.`,
            )
          }
          if (res.mode === 'new' && !isDraftEmpty(before)) {
            toast({
              title: 'A nova proposta substituiu a anterior',
              tone: 'info',
              action: {
                label: 'Desfazer',
                onClick: () => {
                  dispatch({
                    type: 'restore_proposal',
                    draft: before,
                    name: nameBefore,
                    nameEditedByUser: nameEditedBefore,
                  })
                  log('desfazer', 'Voltou para a proposta anterior no construtor.')
                },
              },
            })
          }
        } else {
          dispatch({
            type: 'agent_message',
            message: { id, role: 'agent', text: res.message, kind: res.kind, options: res.options },
          })
          if (res.kind === 'refusal') {
            log(
              'recusa_acao_perigosa',
              `Assistente recusou: "${text}" (${res.category === 'escrita' ? 'pedido para alterar dados' : 'pedido de permissão'}).`,
            )
          }
        }
      } catch (error) {
        const message =
          error instanceof AgentError ? error.message : 'O assistente encontrou um erro inesperado.'
        dispatch({
          type: 'agent_error',
          message: {
            id: createId('m'),
            role: 'agent',
            kind: 'error',
            text: `${message} Sua proposta e suas edições foram mantidas.`,
            retryPrompt: text,
          },
        })
        log('falha_agente', `Falha ao consultar o assistente: ${message}`)
      }
    },
    [agent, failArmed, log, toast, user],
  )

  const setDraft = useCallback((draft: QueryDraft) => dispatch({ type: 'set_draft', draft }), [])

  const acceptBlock = useCallback(
    (id: string) => {
      const block = findBlock(stateRef.current.draft, id)
      if (!block) return
      setDraft(replaceBlock(stateRef.current.draft, { ...block, status: 'accepted' }))
      log('bloco_aceito', `Aceitou a sugestão "${describeBlock(block)}".`)
    },
    [log, setDraft],
  )

  const acceptHighConfidence = useCallback(() => {
    const draft = stateRef.current.draft
    const targets = pendingAiBlocks(draft).filter((b) => b.confidence !== 'baixa')
    if (!targets.length) return
    setDraft(acceptAll(draft, (b) => b.confidence !== 'baixa'))
    log('bloco_aceito', `Aceitou ${targets.length} sugestões de alta/média confiança de uma vez.`)
  }, [log, setDraft])

  const removeBlock = useCallback(
    (id: string) => {
      const before = stateRef.current.draft
      const block = findBlock(before, id)
      if (!block) return
      setDraft(removeFromDraft(before, id))
      log('bloco_removido', `Removeu "${describeBlock(block)}".`)
      toast({
        title: 'Bloco removido',
        description: describeBlock(block),
        tone: 'info',
        action: {
          label: 'Desfazer',
          onClick: () => {
            dispatch({ type: 'set_draft', draft: before })
            log('desfazer', `Restaurou o bloco "${describeBlock(block)}".`)
          },
        },
      })
    },
    [log, setDraft, toast],
  )

  const saveBlock = useCallback(
    (block: Block, mode: 'edit' | 'add') => {
      const draft = stateRef.current.draft
      if (mode === 'add') {
        let next = addBlock(draft, { ...block, status: 'edited' })
        if (block.kind !== 'source') next = ensureSourceFor(next, block.fieldId)
        setDraft(next)
        log('bloco_adicionado', `Adicionou "${describeBlock(block)}" sem usar a IA.`)
        return
      }
      const old = findBlock(draft, block.id)
      let next = replaceBlock(draft, { ...block, status: 'edited' })
      if (block.kind !== 'source') next = ensureSourceFor(next, block.fieldId)
      setDraft(next)
      log('bloco_editado', `Editou "${old ? describeBlock(old) : ''}" → "${describeBlock(block)}".`)
    },
    [log, setDraft],
  )

  const setLimit = useCallback(
    (limit: number | null) => {
      setDraft({ ...stateRef.current.draft, limit })
      log(
        'bloco_editado',
        limit ? `Definiu limite de ${limit} linhas.` : 'Removeu o limite de linhas.',
      )
    },
    [log, setDraft],
  )

  const requestAccess = useCallback(
    (block: Block) => {
      const label =
        block.kind === 'source' ? sourceLabel(block.sourceId) : fieldLabel(block.fieldId)
      log(
        'solicitacao_acesso',
        `Solicitou acesso a "${label}". Encaminhado ao gestor; nenhum acesso foi concedido automaticamente.`,
      )
      toast({
        title: 'Solicitação registrada',
        description: `Seu gestor vai avaliar o acesso a "${label}". Até lá, o bloco continua bloqueado.`,
        tone: 'info',
      })
    },
    [log, toast],
  )

  const api: BuilderApi = useMemo(
    () => ({
      state,
      startNew,
      openReport,
      close: () => dispatch({ type: 'close' }),
      send,
      acceptBlock,
      acceptHighConfidence,
      removeBlock,
      saveBlock,
      setLimit,
      requestAccess,
      rename: (name) => dispatch({ type: 'rename', name }),
      setMeta: (meta) => dispatch({ type: 'set_meta', ...meta }),
      clearDiff: () => dispatch({ type: 'clear_diff' }),
      markSaved: (args) => dispatch({ type: 'saved', ...args }),
      failArmed,
      armFailure: () => setFailArmed(true),
    }),
    [
      state,
      startNew,
      openReport,
      send,
      acceptBlock,
      acceptHighConfidence,
      removeBlock,
      saveBlock,
      setLimit,
      requestAccess,
      failArmed,
    ],
  )

  return <BuilderContext.Provider value={api}>{children}</BuilderContext.Provider>
}
