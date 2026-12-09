'use client'

import { LuChevronDown as ChevronDown } from 'react-icons/lu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { PlatformLogo } from '@/components/ui/platform-logo'
import {
  SWITCH_PLATFORMS,
  SWITCH_PLATFORM_LABEL,
  isSwitchPlatform,
  platformCookie,
  type PlatformCounts,
  type SwitchPlatform,
} from '@/lib/paid-media/platform'

interface Props {
  value: SwitchPlatform
  /** Accounts per platform, over the unfiltered list. */
  counts: PlatformCounts
  /** Fires after the cookie is written; the caller syncs the URL. */
  onChange: (platform: SwitchPlatform) => void
}

/**
 * Meta / Google choice shared by Reportes and Clientes. The choice is written
 * to the `pm_platform` cookie so the other screen (and the next visit) render
 * the same platform server-side; the caller mirrors it in `?platform=`.
 *
 * Built on the project's Radix dropdown: it brings the menu / menuitemradio
 * roles, arrow-key navigation, Escape and focus return to the chip.
 */
export function PlatformSwitch({ value, counts, onChange }: Props) {
  function select(next: string) {
    if (!isSwitchPlatform(next) || next === value) return
    document.cookie = platformCookie(next)
    onChange(next)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Plataforma: ${SWITCH_PLATFORM_LABEL[value]}`}
        className="group inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-[13px] font-semibold text-foreground outline-none transition-colors duration-150 ease-in hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary/30 data-[state=open]:bg-primary/5"
      >
        <PlatformLogo platform={value} />
        <span className="hidden sm:inline">{SWITCH_PLATFORM_LABEL[value]}</span>
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-secondary px-1.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
          {counts[value]}
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-auto min-w-[240px] p-1">
        <DropdownMenuRadioGroup value={value} onValueChange={select}>
          {SWITCH_PLATFORMS.map((platform) => (
            <DropdownMenuRadioItem
              key={platform}
              value={platform}
              className="cursor-pointer gap-2.5 rounded-md py-2 text-[13px] font-medium text-foreground transition-colors duration-150 ease-in hover:bg-primary/5 focus:bg-primary/5 data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground"
            >
              <PlatformLogo platform={platform} />
              <span className="flex-1 whitespace-nowrap">{SWITCH_PLATFORM_LABEL[platform]}</span>
              <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                {counts[platform]} {counts[platform] === 1 ? 'cuenta' : 'cuentas'}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
