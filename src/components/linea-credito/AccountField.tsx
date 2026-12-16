'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { PlatformLogo } from '@/components/ui/platform-logo'
import type { LcAccount } from '@/lib/linea-credito/order'
import { timezoneOffset } from '@/lib/linea-credito/options'
import { Field, FIELD_CLASS, FIELD_LABEL_CLASS, errorId } from './Field'
import { PlatformTile } from './PlatformTile'

interface Props {
  id: string
  label: string
  /** Accounts offered, without the one chosen in the other field of a traspaso. */
  accounts: LcAccount[]
  selected: LcAccount | undefined
  onSelect: (id: string | null) => void
  footer: React.ReactNode
  error?: string
}

/** Search by name or ID; once chosen, the account takes the place of the input. */
export function AccountField({ id, label, accounts, selected, onSelect, footer, error }: Props) {
  const [query, setQuery] = useState('')

  if (selected) {
    const details = [
      selected.externalId,
      selected.currency,
      timezoneOffset(selected.timezone),
      selected.businessManagerId && `${selected.platform === 'tiktok' ? 'BC' : 'BM'} ${selected.businessManagerId}`,
    ]
    return (
      <div className="min-w-0">
        <span className={FIELD_LABEL_CLASS}>{label}</span>
        <div className="flex h-[72px] min-w-0 items-center gap-3.5 rounded-xl border border-border bg-input px-3.5 dark:bg-secondary/70">
          <PlatformTile platform={selected.platform} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{selected.name}</p>
            <p className="mt-0.5 truncate text-xs tabular-nums text-muted-foreground">
              {details.filter(Boolean).join(' · ')}
            </p>
          </div>
          <Button type="button" variant="outline" className="border-border text-[13px]" onClick={() => onSelect(null)}>
            Cambiar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <Field id={id} label={label} error={error}>
      <Combobox
        id={id}
        items={accounts.map((a) => ({
          id: a.id,
          label: a.name,
          meta: `${a.externalId} · ${a.currency}`,
          icon: <PlatformLogo platform={a.platform} className="size-[18px]" />,
        }))}
        query={query}
        onQueryChange={setQuery}
        onSelect={(accountId) => {
          setQuery('')
          onSelect(accountId)
        }}
        placeholder="Buscá por nombre o ID"
        emptyMessage="No encontramos esa cuenta"
        footer={footer}
        invalid={Boolean(error)}
        describedBy={error ? errorId(id) : undefined}
        inputClassName={FIELD_CLASS}
      />
    </Field>
  )
}
