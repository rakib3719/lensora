'use client';

import { ArrowUpRight, CalendarCheck2, Heart, MapPin, Star, Users } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React from 'react';
import { toast } from 'sonner';

import { formatBdtFromMinor } from '@/components/studios/studio-badges';
import { useCurrentUser } from '@/hooks/use-auth';
import { useToggleFavouriteStudio } from '@/hooks/use-studios';
import { cn } from '@/lib/utils';
import type { PublicStudioItem } from '@/types/studio';

interface StudioCardProps {
  studio: PublicStudioItem;
}

export function StudioCard({ studio }: StudioCardProps) {
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const toggleFavMutation = useToggleFavouriteStudio();

  const coverUrl = studio.coverImage ?? studio.images[0]?.imageUrl ?? '/images/auth-studio.jpg';

  const handleToggleFavourite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      toast.info('Sign in to save favourite studios.');
      router.push(`/login?redirect=${encodeURIComponent(`/studios/${studio.slug}`)}`);
      return;
    }

    try {
      const res = await toggleFavMutation.mutateAsync(studio.id);
      toast.success(res.favourited ? 'Saved to favourites.' : 'Removed from favourites.');
    } catch {
      // Handled by Axios interceptor
    }
  };

  return (
    <article className="group rounded-2xl border border-[#292929] bg-[#171717] hover:border-[#FF6B2C]/60 overflow-hidden flex flex-col transition-all duration-200">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D0D0D]">
        <Link href={`/studios/${studio.slug}`} className="block w-full h-full">
          <Image
            src={coverUrl}
            alt={`${studio.name} in ${studio.area}, Dhaka`}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
          />
        </Link>
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D0D0D]/80 via-transparent to-[#0D0D0D]/25"
          aria-hidden="true"
        />

        <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-[#0D0D0D]/85 backdrop-blur-xs px-2.5 py-1 text-[11px] font-medium text-[#FAF7F2]">
          {studio.category.name}
        </span>

        <button
          type="button"
          onClick={handleToggleFavourite}
          disabled={toggleFavMutation.isPending}
          aria-label={studio.isFavourited ? `Remove ${studio.name} from favourites` : `Save ${studio.name} to favourites`}
          aria-pressed={studio.isFavourited}
          className={cn(
            'absolute right-3 top-3 h-9 w-9 rounded-full border backdrop-blur-xs inline-flex items-center justify-center transition-colors cursor-pointer',
            studio.isFavourited
              ? 'border-[#FF6B2C] bg-[#FF6B2C] text-[#0D0D0D]'
              : 'border-white/20 bg-[#0D0D0D]/75 text-[#FAFAFA] hover:border-[#FF6B2C]'
          )}
        >
          <Heart className={cn('h-4 w-4', studio.isFavourited && 'fill-current')} />
        </button>

        <div className="pointer-events-none absolute left-3 right-3 bottom-3 flex items-end justify-between gap-2">
          <div className="inline-flex items-center gap-1 text-xs text-[#E4E0D8]">
            <MapPin className="h-3.5 w-3.5 text-[#FF6B2C] shrink-0" />
            <span className="truncate">{studio.area}, Dhaka</span>
          </div>
          {studio.reviewCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0D0D0D]/85 px-2 py-0.5 text-[11px] font-semibold text-[#FAFAFA]">
              <Star className="h-3 w-3 fill-[#FF6B2C] text-[#FF6B2C]" />
              <span>{studio.averageRating}</span>
            </span>
          )}
        </div>
      </div>

      <Link
        href={`/studios/${studio.slug}`}
        className="p-5 flex-1 flex flex-col justify-between gap-4"
      >
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-heading text-base font-semibold text-[#FAFAFA] group-hover:text-[#FF6B2C] transition-colors line-clamp-1">
              {studio.name}
            </h3>
            <ArrowUpRight className="h-4 w-4 text-[#737373] group-hover:text-[#FF6B2C] shrink-0 mt-0.5 transition-colors" />
          </div>
          <p className="text-xs text-[#A3A3A3] line-clamp-2 leading-relaxed">
            {studio.description}
          </p>
        </div>

        <div className="pt-3 border-t border-[#292929] flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-[#FAFAFA] tabular-nums">
              {formatBdtFromMinor(studio.startingHourlyRate)}
              <span className="text-[11px] font-normal text-[#A3A3A3]"> / hr</span>
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#A3A3A3]">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-[#737373]" />
              <span>Up to {studio.maxCapacity}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <CalendarCheck2 className="h-3.5 w-3.5" />
              <span>
                {studio.availableSlotCount > 0
                  ? `${studio.availableSlotCount} open hrs`
                  : `${studio.rooms.length} room${studio.rooms.length === 1 ? '' : 's'}`}
              </span>
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
