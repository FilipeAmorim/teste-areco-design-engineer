import { FlaskConical } from 'lucide-react'
import { Select, Tooltip } from '../../design-system'
import { publishableGroups, roleOf, USERS } from '../../domain/permissions'
import { useApp } from '../../state/store'

function permissionSummary(userId: string): string {
  const user = USERS.find((u) => u.id === userId)
  if (!user) return ''
  const role = roleOf(user)
  const groups = publishableGroups(user)
  const parts = [
    role.sources === 'all' ? 'Vê todo o esquema' : `Vê ${role.sources.length} fontes`,
    role.sensitiveFields === 'all'
      ? 'todos os campos sensíveis'
      : role.sensitiveFields.length
        ? `${role.sensitiveFields.length} campos sensíveis`
        : 'nenhum campo sensível',
    groups.length ? `publica para ${groups.join(', ')}` : 'não publica',
    role.canSeeSql ? 'vê SQL' : 'não vê SQL',
  ]
  return parts.join(' · ')
}

/** Troca de persona — existe só para demonstrar permissões. */
export function UserSwitcher() {
  const { user, switchUser } = useApp()
  return (
    <div className="flex items-center gap-2">
      <Tooltip
        content="Modo demonstração: troque de persona para ver como as permissões mudam a experiência."
        side="bottom"
      >
        <span
          tabIndex={0}
          className="hidden items-center gap-1 rounded-full whitespace-nowrap border border-warning-border bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning sm:inline-flex"
        >
          <FlaskConical aria-hidden className="size-3" />
          Modo demonstração
        </span>
      </Tooltip>
      <label htmlFor="persona" className="sr-only">
        Persona da demonstração
      </label>
      <Select
        id="persona"
        value={user.id}
        onChange={(e) => switchUser(e.target.value)}
        className="h-9 w-auto min-w-0 sm:min-w-56"
        aria-describedby="persona-summary"
        options={USERS.map((u) => ({ value: u.id, label: `${u.name} — ${u.title}` }))}
      />
      <span id="persona-summary" className="sr-only">
        {permissionSummary(user.id)}
      </span>
    </div>
  )
}
