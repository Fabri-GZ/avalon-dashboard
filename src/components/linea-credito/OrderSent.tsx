import Link from 'next/link'
import { LuCheck as Check } from 'react-icons/lu'
import { Button } from '@/components/ui/button'
import { formatOrderDate } from '@/lib/linea-credito/format'
import { MY_ORDERS_HREF } from '@/lib/linea-credito/routes'

interface Props {
  sentAt: string
  onNewOrder: () => void
}

/** Thank-you screen. */
export function OrderSent({ sentAt, onNewOrder }: Props) {
  return (
    <div className="mx-auto my-20 flex max-w-[560px] flex-col items-center gap-4 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-status-done/15 text-status-done">
        <Check className="size-[30px]" strokeWidth={2.5} />
      </div>
      <h1 role="status" className="text-[26px] font-bold">
        Pedido del {formatOrderDate(sentAt)} enviado
      </h1>
      <p className="text-[15px] leading-relaxed text-muted-foreground">
        Lo revisa el equipo de Avalon y te pasa los datos de pago. Vas a ver cada cambio de estado en Mis pedidos.
      </p>
      <div className="mt-3 flex gap-3 max-sm:w-full max-sm:flex-col">
        <Button asChild className="h-12 rounded-xl px-6 font-semibold">
          <Link href={MY_ORDERS_HREF}>Ver mis pedidos</Link>
        </Button>
        <Button type="button" variant="outline" className="h-12 rounded-xl border-border px-[18px]" onClick={onNewOrder}>
          Hacer otro pedido
        </Button>
      </div>
    </div>
  )
}
