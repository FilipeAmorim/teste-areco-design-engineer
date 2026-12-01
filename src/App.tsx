import { FileBarChart2, Palette, ScrollText, Wrench } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button, cx, Dialog, ToastProvider } from './design-system'
import { isDraftEmpty } from './domain/draft'
import { AuditLog } from './features/audit-log/AuditLog'
import { BuilderProvider } from './features/report-builder/BuilderProvider'
import { BuilderScreen } from './features/report-builder/BuilderScreen'
import { useBuilder } from './features/report-builder/builderContext'
import { DemoControls } from './features/user-switcher/DemoControls'
import { DesignSystemPage } from './features/design-system-page/DesignSystemPage'
import { ReportList } from './features/report-list/ReportList'
import { UserSwitcher } from './features/user-switcher/UserSwitcher'
import { AppProvider } from './state/AppProvider'

type Screen = 'list' | 'builder' | 'audit' | 'design'

function NavButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean
  onClick: () => void
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors [&_svg]:size-4',
        active
          ? 'bg-primary-soft text-primary'
          : 'text-muted hover:bg-surface-muted hover:text-text',
      )}
    >
      {icon}
      <span className="hidden sm:inline">{children}</span>
      <span className="sr-only sm:hidden">{children}</span>
    </button>
  )
}

function Shell() {
  const [screen, setScreen] = useState<Screen>('list')
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null)
  const builder = useBuilder()
  const { draft, baseDraft } = builder.state
  // Há trabalho não salvo no construtor? Evita descartar rascunho sem querer.
  const dirty =
    builder.state.active &&
    !isDraftEmpty(draft) &&
    JSON.stringify(draft) !== JSON.stringify(baseDraft)

  const guard = (action: () => void) => {
    if (dirty) setPendingAction(() => action)
    else action()
  }
  const goBuilderNew = () =>
    guard(() => {
      builder.startNew()
      setScreen('builder')
    })
  const goBuilderOpen = (reportId: string) =>
    guard(() => {
      builder.openReport(reportId)
      setScreen('builder')
    })

  return (
    <div className="flex h-dvh flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow-md"
      >
        Pular para o conteúdo
      </a>
      <header className="z-30 shrink-0 border-b border-border bg-surface">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
          <div className="flex items-center gap-2">
            <span
              aria-hidden
              className="flex size-8 items-center justify-center rounded-md bg-primary text-inverse"
            >
              <FileBarChart2 className="size-4" />
            </span>
            <div className="hidden leading-tight sm:block">
              <p className="text-sm font-semibold text-text">Relatórios</p>
              <p className="hidden text-xs text-muted md:block">
                Protótipo · relatório por conversa
              </p>
            </div>
          </div>
          <nav aria-label="Principal" className="flex items-center gap-1">
            <NavButton
              active={screen === 'list'}
              onClick={() => setScreen('list')}
              icon={<FileBarChart2 />}
            >
              Relatórios
            </NavButton>
            <NavButton
              active={screen === 'builder'}
              onClick={() => (builder.state.active ? setScreen('builder') : goBuilderNew())}
              icon={<Wrench />}
            >
              Construtor
            </NavButton>
            <NavButton
              active={screen === 'audit'}
              onClick={() => setScreen('audit')}
              icon={<ScrollText />}
            >
              Auditoria
            </NavButton>
            <NavButton
              active={screen === 'design'}
              onClick={() => setScreen('design')}
              icon={<Palette />}
            >
              Design system
            </NavButton>
          </nav>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <DemoControls />
            <UserSwitcher />
          </div>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {screen === 'list' && <ReportList onNew={goBuilderNew} onOpen={goBuilderOpen} />}
        {screen === 'builder' && <BuilderScreen onBack={() => setScreen('list')} />}
        {screen === 'audit' && <AuditLog />}
        {screen === 'design' && <DesignSystemPage />}
      </main>
      <Dialog
        open={pendingAction !== null}
        onClose={() => setPendingAction(null)}
        role="alertdialog"
        size="sm"
        title="Descartar o rascunho atual?"
        description="O relatório em construção tem alterações que não foram salvas. Se continuar, a conversa e a proposta serão descartadas."
        footer={
          <>
            <Button onClick={() => setPendingAction(null)}>Continuar editando</Button>
            <Button
              variant="danger"
              onClick={() => {
                pendingAction?.()
                setPendingAction(null)
              }}
            >
              Descartar e continuar
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          Dica: use “Revisar e salvar” para guardar como relatório pessoal antes de começar outro.
        </p>
      </Dialog>
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <AppProvider>
        <BuilderProvider>
          <Shell />
        </BuilderProvider>
      </AppProvider>
    </ToastProvider>
  )
}
