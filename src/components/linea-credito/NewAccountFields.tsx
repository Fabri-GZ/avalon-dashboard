import { cn } from '@/lib/utils'
import { CURRENCIES, PLATFORMS, TIKTOK_CATEGORIES, TIMEZONE_GROUPS, timezoneLabel } from '@/lib/linea-credito/options'
import type { LineErrors, NewAccountDraft } from '@/lib/linea-credito/order'
import { FIELD_LABEL_CLASS } from './Field'
import { PlatformTile } from './PlatformTile'
import { SelectField } from './SelectField'
import { TextField } from './TextField'

interface Props {
  idPrefix: string
  value: NewAccountDraft
  onChange: (changes: Partial<NewAccountDraft>) => void
  errors: LineErrors
}

/** Data of the account to create ("Alta y carga"). */
export function NewAccountFields({ idPrefix, value, onChange, errors }: Props) {
  const isTikTok = value.platform === 'tiktok'

  return (
    <div className="flex flex-col gap-5 border-b border-border pb-5">
      <div>
        <span id={`${idPrefix}-platform`} className={FIELD_LABEL_CLASS}>
          Plataforma de la cuenta nueva
        </span>
        <div role="group" aria-labelledby={`${idPrefix}-platform`} className="grid grid-cols-2 gap-3">
          {PLATFORMS.map(({ value: platform, label }) => {
            const active = platform === value.platform
            return (
              <button
                key={platform}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ platform })}
                className={cn(
                  'flex h-16 cursor-pointer items-center gap-3 rounded-xl border px-3.5 text-[15px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/30',
                  active
                    ? 'border-primary bg-primary/10 font-semibold text-foreground'
                    : 'border-border bg-input font-medium text-muted-foreground hover:bg-primary/5 dark:bg-secondary/70',
                )}
              >
                <PlatformTile platform={platform} />
                {label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <TextField
          id={`${idPrefix}-name`}
          label="Nombre de la cuenta"
          placeholder="Ej: Marca Verano 2027"
          maxLength={200}
          value={value.name}
          onValueChange={(name) => onChange({ name })}
          error={errors.name}
          fieldClassName="sm:col-span-2"
        />
        <SelectField
          id={`${idPrefix}-currency`}
          label="Divisa"
          value={value.currency}
          onValueChange={(currency) => onChange({ currency })}
          groups={[{ options: CURRENCIES }]}
        />
        <SelectField
          id={`${idPrefix}-timezone`}
          label="Zona horaria"
          value={value.timezone}
          onValueChange={(timezone) => onChange({ timezone })}
          groups={TIMEZONE_GROUPS}
          valueLabel={timezoneLabel(value.timezone)}
        />
        <TextField
          id={`${idPrefix}-bm`}
          label={`${isTikTok ? 'Business Center' : 'Business Manager'} (opcional)`}
          placeholder="Solo números"
          inputMode="numeric"
          value={value.businessManagerId}
          onValueChange={(text) => onChange({ businessManagerId: text.replace(/\D/g, '').slice(0, 20) })}
          className="tabular-nums"
          fieldClassName="sm:col-span-2"
        />
        {isTikTok && (
          <>
            <SelectField
              id={`${idPrefix}-category`}
              label="Categoría"
              placeholder="Elegí una"
              value={value.category}
              onValueChange={(category) => onChange({ category })}
              groups={[{ options: TIKTOK_CATEGORIES }]}
              error={errors.category}
            />
            <TextField
              id={`${idPrefix}-email`}
              label="Mail de la cuenta"
              type="email"
              placeholder="ads@tumarca.com"
              maxLength={200}
              value={value.email}
              onValueChange={(email) => onChange({ email })}
              error={errors.email}
              fieldClassName="sm:col-span-2"
            />
            <TextField
              id={`${idPrefix}-website`}
              label="Web"
              placeholder="https://tumarca.com"
              maxLength={500}
              value={value.website}
              onValueChange={(website) => onChange({ website })}
              error={errors.website}
              fieldClassName="sm:col-span-3"
            />
          </>
        )}
      </div>
    </div>
  )
}
