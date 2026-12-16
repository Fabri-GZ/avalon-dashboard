'use client'

import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { useFocusTrap } from '@/hooks/useFocusTrap'

export type LeaveReason = 'restart' | 'section' | 'logout'

const COPY: Record<LeaveReason, { title: string; body: string; confirm: string }> = {
  restart: {
    title: '¿Empezar un pedido nuevo?',
    body: 'Todavía no enviaste este pedido. Si empezás de nuevo, se borra lo que cargaste.',
    confirm: 'Empezar de nuevo',
  },
  section: {
    title: '¿Salir sin enviar el pedido?',
    body: 'Lo que cargaste queda guardado en esta pestaña. Si la cerrás, se borra.',
    confirm: 'Salir',
  },
  logout: {
    title: '¿Cerrar sesión sin enviar el pedido?',
    body: 'Si cerrás sesión, se borra lo que cargaste.',
    confirm: 'Cerrar sesión',
  },
}

const TITLE_ID = 'leave-order-title'

interface Props {
  reason: LeaveReason
  onConfirm: () => void
  onCancel: () => void
}

/** Same shell as `MissingPrimaryConversionModal`: portal, focus trap, Escape and backdrop cancel. */
export function LeaveOrderModal({ reason, onConfirm, onCancel }: Props) {
  const { containerRef, trapTab } = useFocusTrap<HTMLDivElement>()
  const { title, body, confirm } = COPY[reason]

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel])

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4" onClick={onCancel}>
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        className="animate-sheet-fade w-full max-w-[460px] rounded-xl bg-card text-card-foreground shadow-lg"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={trapTab}
      >
        <div className="border-b border-border px-5 pt-4 pb-3">
          <h2 id={TITLE_ID} className="text-base font-semibold leading-snug">
            {title}
          </h2>
        </div>
        <div className="space-y-4 px-5 py-4">
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">{body}</p>
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            <Button variant="outline" className="h-10 border-border text-sm font-bold sm:flex-1" onClick={onConfirm}>
              {confirm}
            </Button>
            <Button data-autofocus className="h-10 text-sm font-bold sm:flex-1" onClick={onCancel}>
              Seguir con el pedido
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
