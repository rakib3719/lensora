import { Aperture } from 'lucide-react';

import { cn } from '@/lib/utils';

type LoaderSize = 'xs' | 'sm' | 'md' | 'lg';
type LoaderTone = 'brand' | 'current' | 'muted';

const sizeStyles: Record<LoaderSize, { box: string; icon: string }> = {
  xs: { box: 'h-3.5 w-3.5', icon: 'h-2.5 w-2.5' },
  sm: { box: 'h-4 w-4', icon: 'h-3 w-3' },
  md: { box: 'h-6 w-6', icon: 'h-[18px] w-[18px]' },
  lg: { box: 'h-14 w-14', icon: 'h-7 w-7' },
};

const toneStyles: Record<LoaderTone, { ring: string; icon: string; glow: string }> = {
  brand: {
    ring: 'text-[#FF6B2C]',
    icon: 'text-[#FF6B2C]',
    glow: 'bg-[#FF6B2C]/20',
  },
  current: {
    ring: 'text-current',
    icon: 'text-current',
    glow: 'bg-transparent',
  },
  muted: {
    ring: 'text-[#A1A1AA]',
    icon: 'text-[#A1A1AA]',
    glow: 'bg-white/10',
  },
};

export type LensoraLoaderProps = {
  size?: LoaderSize;
  tone?: LoaderTone;
  label?: React.ReactNode;
  description?: React.ReactNode;
  layout?: 'inline' | 'stacked';
  className?: string;
  labelClassName?: string;
  descriptionClassName?: string;
};

export function LensoraLoader({
  size = 'sm',
  tone = 'brand',
  label,
  description,
  layout = 'inline',
  className,
  labelClassName,
  descriptionClassName,
}: LensoraLoaderProps) {
  const mark = (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center',
        sizeStyles[size].box
      )}
    >
      <span
        className={cn(
          'pointer-events-none absolute inset-0 rounded-full blur-md opacity-70',
          toneStyles[tone].glow
        )}
      />
      <svg
        viewBox="0 0 48 48"
        fill="none"
        className={cn(
          'absolute inset-0 h-full w-full motion-safe:animate-spin motion-reduce:animate-none [animation-duration:1.15s]',
          toneStyles[tone].ring
        )}
      >
        <circle cx="24" cy="24" r="19" stroke="currentColor" strokeOpacity="0.18" strokeWidth="3.5" />
        <path
          d="M24 5a19 19 0 0 1 16.45 9.5"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="38.5" cy="16.5" r="2" fill="currentColor" />
      </svg>
      <Aperture
        strokeWidth={1.8}
        className={cn('relative', sizeStyles[size].icon, toneStyles[tone].icon)}
      />
    </span>
  );

  if (layout === 'stacked') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn('flex flex-col items-center justify-center gap-3 text-center', className)}
      >
        {mark}
        {label ? (
          <p className={cn('text-sm font-medium text-[#FAFAFA]', labelClassName)}>{label}</p>
        ) : null}
        {description ? (
          <p className={cn('text-xs text-[#A1A1AA]', descriptionClassName)}>{description}</p>
        ) : null}
      </div>
    );
  }

  if (label || description) {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn('inline-flex items-center gap-2.5', className)}
      >
        {mark}
        <span className="min-w-0 text-left">
          {label ? (
            <span className={cn('block text-sm text-[#FAFAFA]', labelClassName)}>{label}</span>
          ) : null}
          {description ? (
            <span className={cn('block text-xs text-[#A1A1AA]', descriptionClassName)}>
              {description}
            </span>
          ) : null}
        </span>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
    >
      {mark}
    </span>
  );
}
