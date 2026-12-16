import { PlatformLogo } from '@/components/ui/platform-logo'
import { cn } from '@/lib/utils'
import { PLATFORM_LABEL, type Platform } from '@/lib/linea-credito/options'

interface Props {
  platform: Platform
  size?: 'default' | 'sm'
}

/** Platform mark on its square. */
export function PlatformTile({ platform, size = 'default' }: Props) {
  return (
    <span
      role="img"
      aria-label={PLATFORM_LABEL[platform]}
      className={cn(
        'flex shrink-0 items-center justify-center bg-secondary',
        size === 'sm' ? 'size-9 rounded-[10px]' : 'size-11 rounded-xl',
      )}
    >
      <PlatformLogo platform={platform} className={size === 'sm' ? 'size-5' : 'size-6'} />
    </span>
  )
}
