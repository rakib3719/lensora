import Link from 'next/link';
import React from 'react';

import { cn } from '@/lib/utils';

interface LensoraLogoProps {
  href?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 24, text: 'text-lg' },
  md: { icon: 30, text: 'text-xl' },
  lg: { icon: 34, text: 'text-2xl' },
} as const;

export function LensoraLogo({ href = '/', size = 'md', className }: LensoraLogoProps) {
  const { icon, text } = SIZE_MAP[size];

  const content = (
    <span className={cn('inline-flex items-center gap-2.5 select-none group', className)}>
      <svg
        width={icon}
        height={icon}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 transition-transform duration-300 group-hover:rotate-12"
      >
        <circle cx="18" cy="18" r="16.5" fill="#F26716" />
        {/* 6-blade camera aperture cut lines matching Lensora brand mark */}
        <path d="M18 11.2L23.9 14.6V21.4L18 24.8L12.1 21.4V14.6L18 11.2Z" fill="#09090B" />
        <path
          d="M18 1.5L22.2 13.6M32.3 9.75L23.9 16.2M32.3 26.25L21.8 22.6M18 34.5L13.8 22.4M3.7 26.25L12.1 19.8M3.7 9.75L14.2 13.4"
          stroke="#09090B"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
      <span className={cn('font-semibold tracking-[-0.03em] text-[#F9F8F6] leading-none', text)}>
        Lensora
      </span>
    </span>
  );

  if (!href) {
    return content;
  }

  return (
    <Link
      href={href}
      className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F26716] rounded-md"
    >
      {content}
    </Link>
  );
}
