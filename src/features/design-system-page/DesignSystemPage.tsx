import { Check, MessageSquareText, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  Badge,
  Banner,
  Button,
  Card,
  CardHeader,
  Checkbox,
  Chip,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  Input,
  Select,
  SkeletonLines,
  Table,
  TabPanel,
  Tabs,
  Textarea,
  useToast,
  type Tone,
} from '../../design-system'
import logo from '../../assets/logo-areco.svg'
import logoLight from '../../assets/logo-areco-light.svg'

const COLOR_GROUPS: { title: string; tokens: string[] }[] = [
  {
    title: 'Superfícies e texto',
    tokens: [
      'bg',
      'surface',
      'surface-muted',
      'surface-sunken',
      'border',
      'border-strong',
      'text',
      'muted',
    ],
  },
  {
    title: 'Marca Areco: ação (laranja ferrugem)',
    tokens: ['primary', 'primary-hover', 'primary-strong', 'primary-soft', 'primary-border'],
  },
  {
    title: 'Marca Areco: navegação (azul-petróleo, ardósia e cinzas do logo)',
    tokens: [
      'sidebar',
      'sidebar-raised',
      'sidebar-border',
      'brand-gray-1',
      'brand-gray-2',
      'brand-gray-3',
    ],
  },
  { title: 'IA (sugestões não revisadas)', tokens: ['ai', 'ai-hover', 'ai-soft', 'ai-border'] },
  {
    title: 'Estados',
    tokens: [
      'info',
      'info-soft',
      'success',
      'success-soft',
      'warning',
      'warning-soft',
      'warning-border',
      'danger',
      'danger-soft',
      'locked',
      'locked-soft',
      'focus',
    ],
  },
]

const TYPE_SCALE = [
  ['text-2xl', 'Título de página'],
  ['text-xl', 'Título de seção'],
  ['text-lg', 'Título de diálogo'],
  ['text-base', 'Texto base'],
  ['text-sm', 'Texto de interface (padrão)'],
  ['text-xs', 'Legendas e metadados'],
] as const

const SPACING = [1, 2, 3, 4, 6, 8, 12]
const RADII = ['rounded-sm', 'rounded-md', 'rounded-lg', 'rounded-xl', 'rounded-full']
const SHADOWS = ['shadow-sm', 'shadow-md', 'shadow-lg']
const TONES: Tone[] = ['neutral', 'primary', 'info', 'ai', 'success', 'warning', 'danger', 'locked']

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <div className="flex flex-col gap-4 p-4">{children}</div>
    </Card>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <p className="w-40 shrink-0 pt-2 text-xs font-medium text-muted">{label}</p>
      <div className="flex flex-1 flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

export function DesignSystemPage() {
  const { toast } = useToast()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a')
  const [choice, setChoice] = useState('a')

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-5 p-4 sm:p-6">
      <div>
        <p className="text-2xs font-semibold tracking-wider text-muted uppercase">
          Referência · Tokens e componentes
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text">Design system</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Tokens em CSS variables (
          <code className="font-mono text-xs">src/design-system/tokens.css</code>), mapeados no
          Tailwind via <code className="font-mono text-xs">@theme</code>. Todo componente usa apenas
          tokens semânticos. A cor da IA marca tudo que veio do agente e ainda não foi revisado pela
          pessoa.
        </p>
      </div>

      <Section
        title="Marca"
        description="Ícone da Areco em duas variantes. A original vai sobre fundo claro; a clara, sobre o menu escuro (só o gradiente do traço principal muda)."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <figure className="flex flex-col items-center gap-3 rounded-md border border-border bg-surface p-6">
            <img src={logo} alt="Areco, variante original" className="h-20 w-auto" />
            <figcaption className="font-mono text-2xs text-muted">
              logo-areco.svg · sobre claro
            </figcaption>
          </figure>
          <figure className="flex flex-col items-center gap-3 rounded-md border border-sidebar-border bg-sidebar p-6">
            <img src={logoLight} alt="Areco, variante clara" className="h-20 w-auto" />
            <figcaption className="font-mono text-2xs text-sidebar-muted">
              logo-areco-light.svg · sobre escuro
            </figcaption>
          </figure>
        </div>
      </Section>

      <Section title="Cores" description="Tokens semânticos. Nunca use cores soltas.">
        {COLOR_GROUPS.map((group) => (
          <div key={group.title}>
            <h3 className="mb-2 text-xs font-semibold text-muted uppercase">{group.title}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {group.tokens.map((t) => (
                <div key={t} className="overflow-hidden rounded-md border border-border">
                  <div className="h-12" style={{ background: `var(--color-${t})` }} />
                  <p className="px-2 py-1 font-mono text-[11px] text-text">--color-{t}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Tipografia" description="Escala com altura de linha definida no token.">
          {TYPE_SCALE.map(([cls, label]) => (
            <p key={cls} className={`${cls} text-text`}>
              {label} <span className="font-mono text-xs text-muted">.{cls}</span>
            </p>
          ))}
        </Section>
        <Section title="Espaçamento, raio e sombra" description="Escala de 4 px (p-1 = 4 px).">
          <div className="flex flex-col gap-1.5">
            {SPACING.map((n) => (
              <div key={n} className="flex items-center gap-2">
                <span className="w-16 font-mono text-[11px] text-muted">{n * 4}px</span>
                <span
                  className="h-3 rounded-sm bg-primary"
                  style={{ width: `calc(var(--spacing) * ${n})` }}
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            {RADII.map((r) => (
              <div
                key={r}
                className={`flex size-16 items-center justify-center border border-border-strong bg-surface-muted ${r}`}
              >
                <span className="font-mono text-[11px] text-muted">
                  {r.replace('rounded-', '')}
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-4">
            {SHADOWS.map((s) => (
              <div
                key={s}
                className={`flex h-14 w-24 items-center justify-center rounded-md bg-surface ${s}`}
              >
                <span className="font-mono text-[11px] text-muted">{s}</span>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <Section title="Botões">
        <Row label="Variantes">
          <Button variant="primary">Primário</Button>
          <Button>Secundário</Button>
          <Button variant="ghost">Fantasma</Button>
          <Button variant="ai" icon={<MessageSquareText />}>
            Ação da IA
          </Button>
          <Button variant="danger" icon={<Trash2 />}>
            Destrutivo
          </Button>
        </Row>
        <Row label="Tamanhos e estados">
          <Button size="sm" icon={<Plus />}>
            Pequeno
          </Button>
          <Button loading>Carregando</Button>
          <Button disabled>Desabilitado</Button>
          <Button
            variant="primary"
            disabled
            disabledReason="Exemplo: sua função não pode publicar."
          >
            Desabilitado com motivo
          </Button>
        </Row>
        <Row label="Rótulo longo (wrap)">
          <div className="w-56 rounded-md border border-dashed border-border p-2">
            <Button size="sm" wrap>
              Pedidos em aberto por cliente com entrega este mês
            </Button>
          </div>
        </Row>
        <Row label="Somente ícone">
          <IconButton label="Aceitar" tone="success" icon={<Check />} />
          <IconButton label="Editar" icon={<Pencil />} />
          <IconButton label="Remover" tone="danger" icon={<X />} />
        </Row>
      </Section>

      <Section
        title="Chips de bloco"
        description="O componente central da proposta. O estado comunica a origem e se precisa de revisão."
      >
        <div className="grid gap-2 md:grid-cols-2">
          <Chip state="ai" label="Situação é Aberto" detail="Sugerido pela IA · confiança alta" />
          <Chip
            state="ai"
            needsReview
            label="Soma de valor total"
            detail="Sugerido pela IA · confiança baixa. Usei o valor total dos itens"
          />
          <Chip state="ai-accepted" label="Cliente" detail="Sugerido pela IA · aceito por você" />
          <Chip state="user" label="UF é SP" detail="Adicionado por você" />
          <Chip
            state="locked"
            label="Limite de crédito"
            detail="Você não tem acesso a Limite de crédito. Peça ao seu gestor."
          />
          <Chip state="ai" label="UF" highlight="added" detail="Novo no último ajuste" />
          <Chip
            state="ai"
            label="Data limite: mês anterior"
            highlight="changed"
            detail="Alterado no último ajuste"
          />
          <Chip
            state="user"
            label="Saldo a entregar"
            highlight="removed"
            detail="Removido no último ajuste"
          />
        </div>
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Campos de formulário">
          <Field label="Nome do relatório" hint="Dica associada por aria-describedby.">
            {({ id, describedBy }) => (
              <Input id={id} aria-describedby={describedBy} placeholder="Ex.: Carteira" />
            )}
          </Field>
          <Field label="Com erro" error="O nome é obrigatório.">
            {({ id, describedBy, invalid }) => (
              <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} />
            )}
          </Field>
          <Field label="Seleção">
            {({ id }) => (
              <Select
                id={id}
                value={choice}
                onChange={setChoice}
                options={[
                  { value: 'a', label: 'Opção A' },
                  { value: 'b', label: 'Opção B' },
                ]}
              />
            )}
          </Field>
          <Field label="Texto longo">{({ id }) => <Textarea id={id} rows={2} />}</Field>
          <Checkbox label="Revisei e aceito" />
          <Field label="Desabilitado">
            {({ id }) => <Input id={id} disabled value="Somente leitura" readOnly />}
          </Field>
        </Section>
        <Section title="Badges e banners">
          <div className="flex flex-wrap gap-2">
            {TONES.map((t) => (
              <Badge key={t} tone={t}>
                {t}
              </Badge>
            ))}
          </div>
          <Banner tone="info" title="Informação">
            Mensagem neutra.
          </Banner>
          <Banner tone="ai" title="Sugestões aguardando revisão">
            Conteúdo vindo da IA.
          </Banner>
          <Banner tone="warning" title="Atenção">
            Algo precisa de cuidado.
          </Banner>
          <Banner tone="danger" title="Bloqueado">
            Ação impedida.
          </Banner>
          <Banner tone="success" title="Pronto">
            Tudo certo.
          </Banner>
          <Banner tone="locked" title="Sem acesso">
            Campo restrito.
          </Banner>
        </Section>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Section title="Estado vazio">
          <EmptyState title="Nenhum relatório encontrado" description="Tente outra busca." />
        </Section>
        <Section title="Estado de erro">
          <ErrorState description="O assistente não respondeu." onRetry={() => undefined} />
        </Section>
        <Section title="Carregando">
          <SkeletonLines lines={5} />
        </Section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Abas" description="Setas ←/→, Home e End navegam.">
          <Tabs
            label="Exemplo de abas"
            idPrefix="ds"
            value={tab}
            onChange={setTab}
            items={[
              { id: 'a', label: 'Conversa' },
              { id: 'b', label: 'Proposta', badge: <Badge tone="ai">3</Badge> },
              { id: 'c', label: 'Prévia' },
            ]}
          />
          {(['a', 'b', 'c'] as const).map((id) => (
            <TabPanel key={id} idPrefix="ds" id={id} active={tab === id}>
              <p className="text-sm text-muted">Conteúdo da aba {id.toUpperCase()}.</p>
            </TabPanel>
          ))}
        </Section>
        <Section title="Diálogo e toast">
          <Row label="Diálogo">
            <Button onClick={() => setDialogOpen(true)}>Abrir diálogo</Button>
          </Row>
          <Row label="Toast com desfazer">
            <Button
              onClick={() =>
                toast({
                  title: 'Relatório salvo',
                  description: 'Exemplo de toast com ação.',
                  action: {
                    label: 'Desfazer',
                    onClick: () => toast({ title: 'Desfeito', tone: 'info' }),
                  },
                })
              }
            >
              Mostrar toast
            </Button>
          </Row>
        </Section>
      </div>

      <Section title="Tabela">
        <Table
          caption="Exemplo de tabela"
          showCaption
          rows={[
            { cliente: 'Mercado Aurora', valor: 'R$ 12.400,00' },
            { cliente: 'Comercial Vale Verde', valor: 'R$ 8.150,50' },
          ]}
          rowKey={(r) => r.cliente}
          columns={[
            { key: 'c', header: 'Cliente', render: (r) => r.cliente, footer: 'Total' },
            {
              key: 'v',
              header: 'Valor',
              align: 'right',
              render: (r) => r.valor,
              footer: 'R$ 20.550,50',
            },
          ]}
        />
      </Section>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Exemplo de diálogo"
        description="Foco preso, Esc fecha e o foco volta para o botão que abriu."
        size="sm"
        footer={
          <>
            <Button onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={() => setDialogOpen(false)}>
              Confirmar
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">Conteúdo do diálogo.</p>
      </Dialog>
    </div>
  )
}
