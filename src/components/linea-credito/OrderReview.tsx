import { Fragment } from 'react'
import { formatCuit } from '@/lib/linea-credito/format'
import { OPERATION_LABEL } from '@/lib/linea-credito/options'
import {
  findAccount,
  formatSignedAmount,
  toMovement,
  type OrderCatalog,
  type OrderLine,
} from '@/lib/linea-credito/order'
import { MovementTitle } from './MovementTitle'
import { PlatformTile } from './PlatformTile'

interface Props {
  catalog: OrderCatalog
  lines: OrderLine[]
  notes: string
}

/**
 * Read-only summary of the order before sending it. The rows share the columns
 * of the list (subgrid), so amounts and currencies line up whatever their
 * length. On a phone the amount goes under the account.
 */
export function OrderReview({ catalog, lines, notes }: Props) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <ol
        aria-label="Cuentas del pedido"
        className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] divide-y divide-border px-4 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto_auto] sm:px-[22px]"
      >
        {lines.map((line, i) => {
          const account = findAccount(catalog, line.accountId)
          const isNew = line.operation === 'alta_y_carga'
          const details = [
            OPERATION_LABEL[line.operation],
            line.billing.legalName.trim(),
            <span key="cuit" className="whitespace-nowrap">
              {formatCuit(line.billing.cuit)}
            </span>,
            line.detail.trim(),
            !isNew && line.removeBusinessManager && 'eliminar BM',
          ].filter(Boolean)
          const movement = toMovement(catalog, line)
          return (
            <li key={line.key} className="col-span-full grid grid-cols-subgrid items-center gap-x-4 gap-y-2 py-[18px]">
              <span className="font-unbounded text-[13px] font-bold text-muted-foreground">
                {String(i + 1).padStart(2, '0')}
              </span>
              <PlatformTile platform={isNew ? line.newAccount.platform : (account?.platform ?? 'meta')} size="sm" />
              <div className="max-sm:col-span-2">
                <p className="break-words text-[15px] font-semibold">
                  <MovementTitle
                    operation={line.operation}
                    accountName={isNew ? line.newAccount.name.trim() : (account?.name ?? '')}
                    destinationName={findAccount(catalog, line.destinationId)?.name}
                  />
                </p>
                <p className="mt-0.5 break-words text-[13px] text-muted-foreground">
                  {details.map((detail, index) => (
                    <Fragment key={index}>
                      {index > 0 && ' · '}
                      {detail}
                    </Fragment>
                  ))}
                </p>
              </div>
              <span className="text-right text-[17px] font-semibold tabular-nums max-sm:col-span-3 max-sm:col-start-1">
                {formatSignedAmount(movement)}
              </span>
              <span className="-ml-2 text-[13px] font-medium text-muted-foreground">{movement.currency}</span>
            </li>
          )
        })}
      </ol>
      {notes.trim() && (
        <p className="whitespace-pre-line break-words border-t border-border px-4 py-4 text-sm sm:px-[22px]">
          <span className="text-muted-foreground">Notas:</span> {notes.trim()}
        </p>
      )}
    </div>
  )
}
