import { Select } from '../../design-system'
import { publishableGroups, roleOf, USERS } from '../../domain/permissions'
import { useApp } from '../../state/store'

function permissionSummary(userId: string): string[] {
  const user = USERS.find((u) => u.id === userId)
  if (!user) return []
  const role = roleOf(user)
  const groups = publishableGroups(user)
  return [
    role.sources === 'all' ? 'Vê todo o esquema' : `Vê ${role.sources.length} fontes de dados`,
    role.sensitiveFields === 'all'
      ? 'Todos os campos sensíveis'
      : role.sensitiveFields.length
        ? `${role.sensitiveFields.length} campos sensíveis liberados`
        : 'Nenhum campo sensível',
    groups.length ? `Publica para ${groups.join(', ')}` : 'Não publica relatórios',
    role.canSeeSql ? 'Vê o SQL gerado' : 'Não vê o SQL',
  ]
}

/** Troca de persona. Existe só para demonstrar permissões. */
export function UserSwitcher({ compact = false }: { compact?: boolean }) {
  const { user, switchUser } = useApp()
  const summary = permissionSummary(user.id)
  return (
    <div className={compact ? 'min-w-0 flex-1' : 'flex flex-col gap-2'}>
      <label
        htmlFor="persona"
        className={
          compact ? 'sr-only' : 'text-2xs font-semibold tracking-wider text-sidebar-muted uppercase'
        }
      >
        Persona da demonstração
      </label>
      <Select
        id="persona"
        value={user.id}
        onChange={switchUser}
        tone={compact ? 'default' : 'sidebar'}
        size={compact ? 'sm' : 'md'}
        aria-describedby="persona-summary"
        options={USERS.map((u) => ({ value: u.id, label: u.name, hint: u.title }))}
      />
      <ul
        id="persona-summary"
        className={
          compact ? 'sr-only' : 'flex flex-col gap-1 text-xs leading-4 text-sidebar-text/85'
        }
      >
        {summary.map((s) => (
          <li key={s} className="flex gap-1.5">
            <span aria-hidden className="text-sidebar-muted">
              ›
            </span>
            {s}
          </li>
        ))}
      </ul>
    </div>
  )
}
