import { Combobox } from '@/components/ui/combobox'
import { FormattedInput } from '@/components/ui/formatted-input'
import { cn } from '@/lib/utils'
import { formatCuit, parseCuitInput } from '@/lib/linea-credito/format'
import { VAT_CONDITIONS, type VatCondition } from '@/lib/linea-credito/options'
import {
  findSavedBilling,
  toBillingDraft,
  type BillingDraft,
  type LineErrors,
  type OrderCatalog,
} from '@/lib/linea-credito/order'
import { Field, FIELD_CLASS, errorId, errorProps } from './Field'
import { SelectField } from './SelectField'

interface Props {
  idPrefix: string
  catalog: OrderCatalog
  value: BillingDraft
  onChange: (billing: BillingDraft) => void
  errors: LineErrors
}

/**
 * Razón social, CUIT and IVA. A saved razón social brings its CUIT and IVA and
 * locks them; any other text is a new entity, saved when the order is sent.
 */
export function BillingFields({ idPrefix, catalog, value, onChange, errors }: Props) {
  const saved = findSavedBilling(catalog, value)
  const isNew = !saved && value.legalName.trim().length > 2

  function changeName(legalName: string) {
    const match = findSavedBilling(catalog, { ...value, legalName })
    if (match) onChange({ ...toBillingDraft(match), legalName })
    // The CUIT and IVA of a saved entity do not carry over to a new one.
    else if (saved) onChange({ legalName, cuit: '', vatCondition: '' })
    else onChange({ ...value, legalName })
  }

  function changeCuit(cuit: string) {
    // The database keeps one entity per CUIT, so a known CUIT is that entity.
    const match = catalog.billingEntities.find((b) => b.cuit === cuit)
    onChange(match ? toBillingDraft(match) : { ...value, cuit })
  }

  return (
    <div className="border-t border-border pt-5">
      <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
        <h3 className="font-poppins text-[13px] font-semibold">Facturación</h3>
        {saved && (
          <span className="rounded-full bg-secondary px-2.5 py-[3px] text-xs text-muted-foreground">Guardada</span>
        )}
        {isNew && (
          <span className="rounded-full bg-accent px-2.5 py-[3px] text-xs text-primary-text">
            Nueva, la guardamos para la próxima
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
        <Field id={`${idPrefix}-legal-name`} label="Razón social" error={errors.legalName}>
          <Combobox
            id={`${idPrefix}-legal-name`}
            items={
              saved
                ? []
                : catalog.billingEntities.map((b) => ({ id: b.id, label: b.legalName, meta: formatCuit(b.cuit) }))
            }
            query={value.legalName}
            onQueryChange={(text) => changeName(text.slice(0, 200))}
            onSelect={(id) => {
              const entity = catalog.billingEntities.find((b) => b.id === id)
              if (entity) onChange(toBillingDraft(entity))
            }}
            placeholder="Escribí o elegí una guardada"
            invalid={Boolean(errors.legalName)}
            describedBy={errors.legalName ? errorId(`${idPrefix}-legal-name`) : undefined}
            inputClassName={FIELD_CLASS}
          />
        </Field>

        <Field id={`${idPrefix}-cuit`} label="CUIT" error={errors.cuit}>
          <FormattedInput
            id={`${idPrefix}-cuit`}
            value={value.cuit}
            onValueChange={changeCuit}
            format={formatCuit}
            parse={parseCuitInput}
            disabled={Boolean(saved)}
            inputMode="numeric"
            placeholder="30-12345678-9"
            {...errorProps(`${idPrefix}-cuit`, errors.cuit)}
            className={cn(FIELD_CLASS, 'disabled:opacity-70', errors.cuit && 'border-destructive')}
          />
        </Field>

        <SelectField
          id={`${idPrefix}-vat`}
          label="Condición frente al IVA"
          placeholder="Elegí una"
          value={value.vatCondition}
          onValueChange={(vatCondition) => onChange({ ...value, vatCondition: vatCondition as VatCondition })}
          groups={[{ options: VAT_CONDITIONS }]}
          disabled={Boolean(saved)}
          error={errors.vatCondition}
        />
      </div>
    </div>
  )
}
