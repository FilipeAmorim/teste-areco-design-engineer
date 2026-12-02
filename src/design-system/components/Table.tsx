import type { ReactNode } from 'react'
import { cx } from './cx'

export interface TableColumn<Row> {
  key: string
  header: ReactNode
  align?: 'left' | 'right'
  render: (row: Row) => ReactNode
  footer?: ReactNode
}

export interface TableProps<Row> {
  columns: TableColumn<Row>[]
  rows: Row[]
  rowKey: (row: Row, index: number) => string
  caption: string
  /** Mostra a legenda visualmente (por padrão só para leitores de tela). */
  showCaption?: boolean
  className?: string
  rowClassName?: (row: Row) => string | undefined
}

export function Table<Row>({
  columns,
  rows,
  rowKey,
  caption,
  showCaption,
  className,
  rowClassName,
}: TableProps<Row>) {
  const hasFooter = columns.some((c) => c.footer !== undefined)
  return (
    <div className={cx('overflow-auto', className)}>
      <table className="w-full border-collapse text-sm">
        <caption className={cx(showCaption ? 'pb-2 text-left text-xs text-muted' : 'sr-only')}>
          {caption}
        </caption>
        <thead className="sticky top-0 z-10 bg-surface-muted">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cx(
                  'border-b border-border-strong px-3 py-2 text-2xs font-semibold tracking-wider whitespace-nowrap text-muted uppercase',
                  c.align === 'right' ? 'text-right' : 'text-left',
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={rowKey(row, i)}
              className={cx(
                'border-b border-border last:border-0 hover:bg-bg',
                rowClassName?.(row),
              )}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cx(
                    'px-3 py-1.5 align-top text-text',
                    c.align === 'right' && 'text-right tabular-nums',
                  )}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {hasFooter && (
          <tfoot className="sticky bottom-0 bg-surface-muted">
            <tr>
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cx(
                    'border-t border-border-strong px-3 py-2 text-sm font-semibold text-text',
                    c.align === 'right' && 'text-right tabular-nums',
                  )}
                >
                  {c.footer}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}
