import {
  FileBarChart2,
  FlaskConical,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Wrench,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Button, cx, Dialog, prefersReducedMotion, ToastProvider, Tooltip } from './design-system'
import { isDraftEmpty } from './domain/draft'
import { AuditLog } from './features/audit-log/AuditLog'
import { BuilderProvider } from './features/report-builder/BuilderProvider'
import { BuilderScreen } from './features/report-builder/BuilderScreen'
import { useBuilder } from './features/report-builder/builderContext'
import { useMediaQuery } from './features/report-builder/useMediaQuery'
import { DemoControls } from './features/user-switcher/DemoControls'
import { DesignSystemPage } from './features/design-system-page/DesignSystemPage'
import { ReportList } from './features/report-list/ReportList'
import { UserSwitcher } from './features/user-switcher/UserSwitcher'
import logoLight from './assets/logo-areco-light.svg'
import { AppProvider } from './state/AppProvider'
import { useApp } from './state/store'

type Screen = 'list' | 'builder' | 'audit' | 'design'

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => unknown
}

const supportsViewTransitions =
  typeof document !== 'undefined' &&
  typeof (document as ViewTransitionDocument).startViewTransition === 'function'

/**
 * Troca de tela com transição suave. Com a View Transitions API, a tela que sai e a que entra
 * fazem um crossfade (ver tokens.css). Sem ela, a tela nova entra com uma animação simples.
 */
function withTransition(update: () => void) {
  const doc = document as ViewTransitionDocument
  if (supportsViewTransitions && !prefersReducedMotion()) {
    doc.startViewTransition?.(() => flushSync(update))
  } else {
    update()
  }
}

const NAV: { id: Screen; label: string; icon: ReactNode }[] = [
  { id: 'list', label: 'Relatórios', icon: <FileBarChart2 /> },
  { id: 'builder', label: 'Construtor', icon: <Wrench /> },
  { id: 'audit', label: 'Auditoria', icon: <ScrollText /> },
  { id: 'design', label: 'Design system', icon: <Palette /> },
]

/** Ícone da marca. Variante clara sobre o menu escuro (o traço principal é escuro no original). */
function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cx('flex size-8 shrink-0 items-center justify-center', className)}>
      <img src={logoLight} alt="Areco" className="h-full w-auto" />
    </span>
  )
}

function Sidebar({
  screen,
  go,
  collapsed,
  animate,
  onToggle,
}: {
  screen: Screen
  go: (s: Screen) => void
  collapsed: boolean
  /** Anima a largura só quando a pessoa alterna o menu (evita deslocar a tela ao navegar). */
  animate: boolean
  onToggle: () => void
}) {
  const { user } = useApp()
  return (
    <aside
      className={cx(
        'flex shrink-0 flex-col overflow-hidden bg-sidebar text-sidebar-text',
        animate && 'transition-[width] duration-(--duration-slow) ease-standard',
        collapsed ? 'w-16' : 'w-60',
      )}
    >
      <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-4">
        <BrandMark />
        {!collapsed && (
          <div className="min-w-0 animate-fade-in leading-tight whitespace-nowrap">
            <p className="text-sm font-semibold text-inverse">Relatórios</p>
            <p className="truncate text-xs text-sidebar-muted">Distribuidora Horizonte</p>
          </div>
        )}
      </div>
      <nav aria-label="Principal" className="flex flex-col gap-0.5 p-2">
        <p
          className={cx(
            'px-2 pt-2 pb-1 text-2xs font-semibold tracking-wider text-sidebar-muted uppercase',
            collapsed && 'sr-only',
          )}
        >
          Menu
        </p>
        {NAV.map((item) => {
          const active = screen === item.id
          const button = (
            <button
              key={item.id}
              type="button"
              onClick={() => go(item.id)}
              aria-current={active ? 'page' : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={cx(
                'relative flex h-9 w-full items-center gap-3 rounded-md px-3 text-left text-sm whitespace-nowrap transition-colors [&_svg]:size-4 [&_svg]:shrink-0',
                active
                  ? 'bg-sidebar-raised font-medium text-inverse before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-primary-border'
                  : 'text-sidebar-text hover:bg-sidebar-raised/60 hover:text-inverse',
              )}
            >
              {item.icon}
              {!collapsed && item.label}
            </button>
          )
          return collapsed ? (
            <Tooltip
              key={item.id}
              content={item.label}
              side="right"
              describe={false}
              className="w-full"
            >
              {button}
            </Tooltip>
          ) : (
            button
          )
        })}
      </nav>
      <div className="px-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          className="flex h-9 w-full items-center gap-3 rounded-md px-3 text-sm whitespace-nowrap text-sidebar-muted transition-colors hover:bg-sidebar-raised/60 hover:text-inverse [&_svg]:size-4 [&_svg]:shrink-0"
        >
          {collapsed ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
          {collapsed ? <span className="sr-only">Expandir menu</span> : 'Recolher menu'}
        </button>
      </div>
      <div className="mt-auto border-t border-sidebar-border p-3">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <Tooltip
              content={`Persona: ${user.name}. Expandir para trocar`}
              side="right"
              describe={false}
            >
              <button
                type="button"
                onClick={onToggle}
                aria-label={`Persona da demonstração: ${user.name}, ${user.title}. Expandir menu para trocar`}
                className="flex size-9 items-center justify-center rounded-md border border-sidebar-border bg-sidebar-raised text-sm font-semibold text-inverse hover:border-sidebar-muted"
              >
                {user.name.charAt(0)}
              </button>
            </Tooltip>
            <DemoControls compact tone="sidebar" />
          </div>
        ) : (
          <div className="animate-fade-in">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap text-sidebar-highlight">
              <FlaskConical aria-hidden className="size-3.5" />
              Ambiente de demonstração
            </p>
            <div className="flex flex-col gap-3">
              <UserSwitcher />
              <DemoControls />
            </div>
            <p className="mt-3 text-xs text-sidebar-muted">
              Protótipo não oficial · desafio do processo seletivo
            </p>
          </div>
        )}
      </div>
    </aside>
  )
}

function TopBar({ screen, go }: { screen: Screen; go: (s: Screen) => void }) {
  return (
    <header className="flex shrink-0 items-center gap-2 border-b border-sidebar-border bg-sidebar px-3 py-2">
      <BrandMark className="size-7" />
      <nav aria-label="Principal" className="flex items-center gap-0.5">
        {NAV.map((item) => {
          const active = screen === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => go(item.id)}
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
              className={cx(
                'flex size-8 items-center justify-center rounded-md transition-colors [&_svg]:size-4',
                active ? 'bg-sidebar-raised text-inverse' : 'text-sidebar-muted hover:text-inverse',
              )}
            >
              {item.icon}
            </button>
          )
        })}
      </nav>
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <DemoControls compact tone="default" />
        <div className="w-36 sm:w-48">
          <UserSwitcher compact />
        </div>
      </div>
    </header>
  )
}

function Shell() {
  const [screen, setScreen] = useState<Screen>('list')
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null)
  // O menu se recolhe sozinho no construtor (que precisa de largura); a pessoa pode alternar.
  const [menuPref, setMenuPref] = useState<{ screen: Screen; collapsed: boolean } | null>(null)
  const collapsed = menuPref?.screen === screen ? menuPref.collapsed : screen === 'builder'
  const builder = useBuilder()
  const wide = useMediaQuery('(min-width: 1024px)')
  const { draft, baseDraft } = builder.state
  // Há trabalho não salvo no construtor? Evita descartar rascunho sem querer.
  const dirty =
    builder.state.active &&
    !isDraftEmpty(draft) &&
    JSON.stringify(draft) !== JSON.stringify(baseDraft)

  const show = (next: Screen, before?: () => void) =>
    withTransition(() => {
      before?.()
      setScreen(next)
    })

  const guard = (action: () => void) => {
    if (dirty) setPendingAction(() => action)
    else action()
  }
  const goBuilderNew = () => guard(() => show('builder', builder.startNew))
  const goBuilderOpen = (reportId: string) =>
    guard(() => show('builder', () => builder.openReport(reportId)))

  const go = (next: Screen) => {
    if (next === screen) return
    if (next === 'builder' && !builder.state.active) goBuilderNew()
    else show(next)
  }

  return (
    <div className={cx('flex h-dvh', wide ? 'flex-row' : 'flex-col')}>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow-md"
      >
        Pular para o conteúdo
      </a>
      {wide ? (
        <Sidebar
          screen={screen}
          go={go}
          collapsed={collapsed}
          animate={menuPref?.screen === screen}
          onToggle={() => setMenuPref({ screen, collapsed: !collapsed })}
        />
      ) : (
        <TopBar screen={screen} go={go} />
      )}
      <main
        id="conteudo"
        tabIndex={-1}
        style={{ viewTransitionName: 'conteudo' }}
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto"
      >
        <div
          key={screen}
          className={cx(
            'flex min-h-0 flex-1 flex-col',
            !supportsViewTransitions && 'animate-screen-in',
          )}
        >
          {screen === 'list' && <ReportList onNew={goBuilderNew} onOpen={goBuilderOpen} />}
          {screen === 'builder' && <BuilderScreen onBack={() => show('list')} />}
          {screen === 'audit' && <AuditLog />}
          {screen === 'design' && <DesignSystemPage />}
        </div>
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
                const action = pendingAction
                setPendingAction(null)
                action?.()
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
