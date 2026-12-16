import { LuLoader } from 'react-icons/lu'

interface Props {
  label: string
  /** CSS color, usually one `--status-*` token. */
  token: string
  spin?: boolean
}

/**
 * One token drives the label text, the dot, the background and the ring.
 * Deriving all four from the same variable is the point: with independent
 * palette classes a color change had to be made in three places and silently
 * drifted when it wasn't.
 *
 * `color-mix` percentages come from the design: 12% for the fill, 28% for the
 * ring.
 */
export function StatusChip({ label, token, spin }: Props) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1"
      style={{
        color: token,
        backgroundColor: `color-mix(in oklab, ${token} 12%, transparent)`,
        // Tailwind's ring utility paints from --tw-ring-color, so the ring colour
        // has to be set through that variable rather than `borderColor`.
        ['--tw-ring-color' as string]: `color-mix(in oklab, ${token} 28%, transparent)`,
      }}
    >
      {spin ? (
        <LuLoader className="h-3 w-3 animate-spin" />
      ) : (
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: token }} />
      )}
      {label}
    </span>
  )
}
