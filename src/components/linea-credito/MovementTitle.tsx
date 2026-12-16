import { LuArrowRight as ArrowRight } from 'react-icons/lu'
import type { Operation } from '@/lib/linea-credito/options'

interface Props {
  operation: Operation
  accountName: string
  destinationName?: string | null
}

/** "Cuenta", "Cuenta (nueva)" or "Cuenta → Cuenta". */
export function MovementTitle({ operation, accountName, destinationName }: Props) {
  if (operation === 'alta_y_carga') return <>{accountName} (nueva)</>
  if (operation !== 'traspaso') return <>{accountName}</>
  return (
    <>
      {accountName}
      <ArrowRight
        role="img"
        aria-label="hacia"
        className="mx-1.5 inline size-4 align-[-2px] text-muted-foreground"
      />
      {destinationName}
    </>
  )
}
