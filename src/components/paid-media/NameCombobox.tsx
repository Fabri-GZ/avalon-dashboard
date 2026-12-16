'use client'

import { useMemo, useState } from 'react'
import { useCombobox } from '@/hooks/useCombobox'
import { INPUT_CLASS } from '@/components/ui/form-styles'
import { normalizePersonName } from '@/lib/paid-media/names'
import { foldText } from '@/lib/utils'
import { LuCheck as Check, LuPlus as Plus, LuTriangleAlert as AlertTriangle } from 'react-icons/lu'

// Combobox de texto libre con autocompletado sobre los valores que la página
// ya cargó — sin query extra. Nacido como `ClientNameCombobox` (D10, ya eliminado)
// para que PM y Operador usen exactamente la misma interacción que Cliente:
// escribir "G" ofrece "Gus", y un valor que no está en la lista se puede
// crear igual, porque van a aparecer PMs/operadores nuevos.
//
// La regla que da sentido al componente se mantiene intacta: la deduplicación
// es confirmada por una persona, nunca automática. Elegir un valor existente
// lo reutiliza byte a byte; una casi-coincidencia (mismo valor ignorando
// acentos/mayúsculas/espacios, pero no idéntico) se MUESTRA con un aviso, no
// se fusiona en silencio; y crear un valor nuevo es un ítem explícito de la
// lista, distinguible de elegir uno existente.

// La única normalización que se aplica al guardar: trim + colapso de espacios
// internos. Nunca case-folding ni quitar acentos — eso queda visible para la
// persona a través del aviso de casi-coincidencia.
const normalizeForSave = (s: string) => normalizePersonName(s) ?? ''

interface Props {
  value: string
  onChange: (name: string) => void
  /** Valores ya existentes, para autocompletar. */
  options: string[]
  placeholder: string
  /** Sustantivo del ítem "crear": "Crear {createLabel} X". */
  createLabel: string
  /** Pregunta del aviso de casi-coincidencia. */
  nearMatchQuestion: string
  id?: string
}

export function NameCombobox({
  value,
  onChange,
  options,
  placeholder,
  createLabel,
  nearMatchQuestion,
  id,
}: Props) {
  const [query, setQuery] = useState(value)

  // Sync local `query` when the controlling `value` prop changes (e.g. the
  // form resets between "editar cuenta" targets), without the cascading
  // re-render an effect-based sync would cause — this is React's documented
  // "adjust state during render" pattern, not a plain effect.
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    setQuery(value)
  }

  const sortedNames = useMemo(
    () => Array.from(new Set(options.filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [options],
  )

  const q = foldText(query)
  const suggestions = useMemo(
    () => (q ? sortedNames.filter((n) => foldText(n).includes(q)) : sortedNames).slice(0, 8),
    [sortedNames, q],
  )

  const normalizedTyped = normalizeForSave(query)
  const exactExisting = sortedNames.find((n) => n === normalizedTyped)
  const nearMatch =
    !exactExisting && normalizedTyped
      ? sortedNames.find((n) => foldText(n) === foldText(normalizedTyped))
      : undefined
  const canCreate = normalizedTyped.length > 0 && !exactExisting && !nearMatch

  // Lista navegable = sugerencias + (si aplica) el ítem de crear al final,
  // en el mismo orden en que se pintan. Un solo índice recorre las dos cosas.
  const navigableCount = suggestions.length + (canCreate ? 1 : 0)
  const { open, setOpen, close, activeIndex, rootRef, listId, getInputProps, getOptionProps } = useCombobox({
    id,
    count: navigableCount,
    optionsKey: `${suggestions.join(' ')}|${canCreate}`,
    onCommit: commitIndex,
  })
  const listOpen = open && navigableCount > 0

  function selectExisting(name: string) {
    setQuery(name)
    onChange(name)
    close()
  }

  function createNew() {
    if (!canCreate) return
    setQuery(normalizedTyped)
    onChange(normalizedTyped)
    close()
  }

  function commitIndex(i: number) {
    if (i < suggestions.length) selectExisting(suggestions[i])
    else createNew()
  }

  return (
    <div ref={rootRef} className="relative">
      <input
        {...getInputProps(listOpen)}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        placeholder={placeholder}
        className={INPUT_CLASS}
      />

      {nearMatch && (
        <p className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-2 text-xs text-amber-700 dark:text-amber-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {/* Las comillas van DENTRO de la expresión, no como texto JSX:
                `react/no-unescaped-entities` solo mira los nodos de texto, así
                que esto renderiza las mismas comillas rectas sin obligar a
                escribir `&quot;` en el fuente. */}
            Existe {`"${nearMatch}"`}, {nearMatchQuestion}{' '}
            <button
              type="button"
              onClick={() => selectExisting(nearMatch)}
              className="font-semibold underline underline-offset-2"
            >
              Usar {`"${nearMatch}"`}
            </button>
          </span>
        </p>
      )}

      {listOpen && (
        <div
          id={listId}
          role="listbox"
          className="absolute z-70 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-border bg-card p-1.5 shadow-lg"
        >
          {suggestions.map((name, i) => (
            <button
              key={name}
              {...getOptionProps(i)}
              role="option"
              aria-selected={name === value}
              onClick={() => selectExisting(name)}
              // El resaltado del teclado usa el mismo `bg-secondary` que el
              // hover del mouse, así que los dos modos de recorrer la lista se
              // ven igual y no hay que aprender dos lenguajes visuales.
              className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-secondary ${
                i === activeIndex ? 'bg-secondary' : ''
              } ${name === value ? 'font-medium' : ''}`}
            >
              {name}
              {name === value && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
            </button>
          ))}

          {canCreate && (
            <button
              {...getOptionProps(suggestions.length)}
              role="option"
              aria-selected={false}
              onClick={createNew}
              className={`mt-0.5 flex w-full items-center gap-2 rounded-md border-t border-border px-3 py-2 text-left text-sm font-medium text-primary hover:bg-primary/5 ${
                suggestions.length === activeIndex ? 'bg-primary/5' : ''
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              Crear {createLabel} {`"${normalizedTyped}"`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
