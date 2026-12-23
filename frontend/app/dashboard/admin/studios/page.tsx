'use client';

import {
  Ban,
  Building2,
  CheckCircle2,
  Clock3,
  DoorOpen,
  Eye,
  MapPin,
  PauseCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';

import {
  formatBdtFromMinor,
  RoomStatusBadge,
  StudioStatusBadge,
  summarizeWeeklySchedule,
} from '@/components/studios/studio-badges';
import { StudioDetailsModal } from '@/components/studios/studio-details-modal';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCurrentUser } from '@/hooks/use-auth';
import {
  useAdminBlockRoom,
  useAdminStudios,
  useAdminUpdateStudioStatus,
} from '@/hooks/use-studios';
import { cn } from '@/lib/utils';
import type { StudioItem, StudioRoomItem, StudioStatus } from '@/types/studio';

export default function AdminStudiosPage() {
  const { data: user, isLoading: meLoading } = useCurrentUser();
  const isAdmin = user?.role === 'ADMIN';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudioStatus | ''>('');
  const [blockedRoomsOnly, setBlockedRoomsOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [detailsStudio, setDetailsStudio] = useState<StudioItem | null>(null);
  const [studioStatusModal, setStudioStatusModal] = useState<{
    studio: StudioItem;
    nextStatus: 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  } | null>(null);
  const [studioReason, setStudioReason] = useState('');

  const [roomBlockModal, setRoomBlockModal] = useState<{
    studioName: string;
    room: StudioRoomItem;
    isBlocked: boolean;
  } | null>(null);
  const [roomBlockReason, setRoomBlockReason] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, isLoading, isFetching, refetch } = useAdminStudios(
    {
      searchTerm: debouncedSearch || undefined,
      status: statusFilter || undefined,
      blockedRoomsOnly: blockedRoomsOnly ? 'true' : undefined,
      page,
      limit: 10,
    },
    { enabled: isAdmin }
  );

  const updateStudioStatusMutation = useAdminUpdateStudioStatus();
  const blockRoomMutation = useAdminBlockRoom();

  const handleConfirmStudioStatus = async () => {
    if (!studioStatusModal) return;
    if (studioStatusModal.nextStatus === 'REJECTED' && studioReason.trim().length < 5) {
      toast.error('Please enter a rejection reason (at least 5 characters).');
      return;
    }

    try {
      await updateStudioStatusMutation.mutateAsync({
        studioId: studioStatusModal.studio.id,
        status: studioStatusModal.nextStatus,
        rejectionReason:
          studioStatusModal.nextStatus === 'REJECTED' ? studioReason.trim() : undefined,
      });
      toast.success(`${studioStatusModal.studio.name} marked as ${studioStatusModal.nextStatus}.`);
      setStudioStatusModal(null);
      setStudioReason('');
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleConfirmRoomBlock = async () => {
    if (!roomBlockModal) return;
    if (roomBlockModal.isBlocked && roomBlockReason.trim().length < 5) {
      toast.error('Please enter a reason (at least 5 characters) for blocking this room.');
      return;
    }

    try {
      await blockRoomMutation.mutateAsync({
        roomId: roomBlockModal.room.id,
        isBlocked: roomBlockModal.isBlocked,
        reason: roomBlockModal.isBlocked ? roomBlockReason.trim() : undefined,
      });
      toast.success(
        roomBlockModal.isBlocked
          ? `${roomBlockModal.room.name} has been blocked.`
          : `${roomBlockModal.room.name} has been unblocked.`
      );
      setRoomBlockModal(null);
      setRoomBlockReason('');
    } catch {
      // Handled by Axios interceptor
    }
  };

  if (meLoading) {
    return (
      <div className="min-h-[55vh] flex items-center justify-center">
        <LensoraLoader
          layout="stacked"
          size="lg"
          tone="brand"
          label="Loading studio governance..."
          description="Verifying admin access"
        />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto mt-12 rounded-3xl border border-rose-500/25 bg-[#111114] p-8 text-center space-y-4">
        <ShieldAlert className="h-8 w-8 text-rose-400 mx-auto" />
        <h1 className="text-xl font-semibold text-[#F9F8F6]">Administrator Access Required</h1>
        <p className="text-sm text-[#A1A1AA]">
          Only Lensora Administrators can moderate studio listings and block specific rooms.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#F26716] text-[#09090B] text-sm font-semibold"
        >
          Back to Overview
        </Link>
      </div>
    );
  }

  const studios = data?.data.studios ?? [];
  const stats = data?.data.stats;
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[2px] w-7 bg-[#F26716] rounded-full" />
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B4B0A8]">
              Admin Moderation
            </span>
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[#FAFAFA]">
            Studios &amp; Rooms Moderation
          </h1>
          <p className="text-sm text-[#9E9AA0]">
            Review studio submissions, approve or suspend listings, and block or unblock individual
            rooms.
          </p>
        </div>

        <button
          type="button"
          disabled={isFetching}
          onClick={() => void refetch()}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-white/12 bg-[#121216] hover:border-white/22 text-xs font-semibold text-[#F9F8F6] cursor-pointer self-start sm:self-auto"
        >
          {isFetching ? (
            <LensoraLoader size="xs" tone="brand" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 text-[#F26716]" />
          )}
          <span>Refresh</span>
        </button>
      </div>

      {/* 5 Overview KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {[
            {
              label: 'Total Studios',
              value: stats.totalStudios,
              icon: Building2,
              accent: 'text-[#F5F2EB] bg-white/[0.05] border-white/12',
            },
            {
              label: 'Pending Review',
              value: stats.pendingStudios,
              icon: Clock3,
              accent: 'text-amber-300 bg-amber-400/12 border-amber-400/30',
            },
            {
              label: 'Approved',
              value: stats.approvedStudios,
              icon: CheckCircle2,
              accent: 'text-emerald-400 bg-emerald-500/12 border-emerald-500/25',
            },
            {
              label: 'Total Rooms',
              value: stats.totalRooms,
              icon: DoorOpen,
              accent: 'text-[#F26716] bg-[#F26716]/14 border-[#F26716]/30',
            },
            {
              label: 'Blocked Rooms',
              value: stats.blockedRooms,
              icon: Ban,
              accent: 'text-rose-400 bg-rose-500/12 border-rose-500/25',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-white/10 bg-[#111114]/95 p-4 flex items-center justify-between"
              >
                <div>
                  <p className="text-[11px] uppercase tracking-[0.13em] text-[#9E9AA0]">
                    {card.label}
                  </p>
                  <p className="text-2xl font-semibold tabular-nums text-[#F9F8F6] mt-1.5">
                    {card.value}
                  </p>
                </div>
                <span
                  className={cn(
                    'h-9 w-9 rounded-xl border inline-flex items-center justify-center',
                    card.accent
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Filter Toolbar + Table */}
      <div className="rounded-3xl border border-white/10 bg-[#111114]/95 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#121216]/80">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl bg-[#09090B] border border-white/10">
              {[
                { label: 'All', value: '' as const },
                { label: 'Pending', value: 'PENDING' as const },
                { label: 'Approved', value: 'APPROVED' as const },
                { label: 'Suspended', value: 'SUSPENDED' as const },
                { label: 'Rejected', value: 'REJECTED' as const },
              ].map((tab) => (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.value);
                    setPage(1);
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all',
                    statusFilter === tab.value
                      ? 'bg-[#F26716] text-[#09090B] font-semibold'
                      : 'text-[#A1A1AA] hover:text-[#F9F8F6]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setBlockedRoomsOnly((prev) => !prev);
                setPage(1);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors',
                blockedRoomsOnly
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  : 'border-white/10 bg-[#09090B] text-[#A1A1AA] hover:text-[#F9F8F6]'
              )}
            >
              <Ban className="h-3.5 w-3.5" />
              <span>Has Blocked Rooms</span>
            </button>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search studio, owner, room..."
              className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 pl-10 pr-3 text-sm text-[#F9F8F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#F26716]"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 flex items-center justify-center">
            <LensoraLoader
              layout="stacked"
              size="lg"
              tone="brand"
              label="Loading platform studios..."
              description="Reviewing listings and room status"
            />
          </div>
        ) : studios.length === 0 ? (
          <div className="py-16 text-center space-y-1">
            <p className="text-base font-medium text-[#F9F8F6]">No studios found</p>
            <p className="text-xs text-[#8E8B94]">
              Approved Studio Owners can create listings from their dashboard.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {studios.map((studio) => (
              <div key={studio.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="h-16 w-24 rounded-2xl overflow-hidden border border-white/12 bg-[#09090B] shrink-0 flex items-center justify-center">
                      {studio.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={studio.coverImage}
                          alt={studio.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Building2 className="h-6 w-6 text-[#52525B]" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-[#F9F8F6]">{studio.name}</h2>
                        <StudioStatusBadge status={studio.status} />
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-[#C8C4BC]">
                          {studio.category.name}
                        </span>
                      </div>
                      <p className="text-xs text-[#9E9AA0] flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#F26716] shrink-0" />
                        <span>
                          {studio.area}, {studio.city} · Owner:{' '}
                          <strong className="text-[#E4E0D8]">{studio.owner?.fullName}</strong> (
                          {studio.owner?.email})
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Admin Studio Moderation Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDetailsStudio(studio)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-white/12 bg-white/[0.04] hover:border-white/25 text-xs font-medium text-[#E4E0D8] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#F26716]" />
                      <span>Details ({studio.images.length})</span>
                    </button>

                    {studio.status !== 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => setStudioStatusModal({ studio, nextStatus: 'APPROVED' })}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-300 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve Studio</span>
                      </button>
                    )}
                    {studio.status !== 'REJECTED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setStudioReason(studio.rejectionReason ?? '');
                          setStudioStatusModal({ studio, nextStatus: 'REJECTED' });
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    )}
                    {studio.status !== 'SUSPENDED' && (
                      <button
                        type="button"
                        onClick={() => setStudioStatusModal({ studio, nextStatus: 'SUSPENDED' })}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-amber-400/30 bg-amber-400/10 hover:bg-amber-400/20 text-xs font-medium text-amber-200 cursor-pointer"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        <span>Suspend</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Rooms List with Admin Specific Room Block/Unblock */}
                <div className="rounded-2xl border border-white/10 bg-[#0B0B0E] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7E7B85]">
                        <th className="py-3 pl-4 pr-3">Room</th>
                        <th className="py-3 px-3">Rate / Hr</th>
                        <th className="py-3 px-3">Capacity</th>
                        <th className="py-3 px-3">Schedule</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 pl-3 pr-4 text-right">Room Moderation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {studio.rooms.map((room) => (
                        <tr key={room.id} className="hover:bg-white/[0.025]">
                          <td className="py-3.5 pl-4 pr-3">
                            <p className="font-semibold text-sm text-[#F9F8F6]">{room.name}</p>
                            {room.isBlockedByAdmin && room.adminBlockReason && (
                              <p className="text-[11px] text-rose-300 mt-0.5">
                                Reason: {room.adminBlockReason}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-3 font-semibold tabular-nums text-[#F5F2EB] whitespace-nowrap">
                            {formatBdtFromMinor(room.hourlyRate, room.currency)}/hr
                          </td>
                          <td className="py-3.5 px-3 text-[#C8C4BC] whitespace-nowrap">
                            Up to {room.capacity}
                          </td>
                          <td className="py-3.5 px-3 text-[#A1A1AA]">
                            {summarizeWeeklySchedule(room.availabilityRules)}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <RoomStatusBadge
                              isActive={room.isActive}
                              isBlockedByAdmin={room.isBlockedByAdmin}
                            />
                          </td>
                          <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">
                            {room.isBlockedByAdmin ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setRoomBlockReason('');
                                  setRoomBlockModal({
                                    studioName: studio.name,
                                    room,
                                    isBlocked: false,
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-300 cursor-pointer"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>Unblock Room</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setRoomBlockReason('');
                                  setRoomBlockModal({
                                    studioName: studio.name,
                                    room,
                                    isBlocked: true,
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-rose-500/35 bg-rose-500/12 hover:bg-rose-500/22 text-xs font-semibold text-rose-200 cursor-pointer"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                <span>Block Room</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="border-t border-white/10 bg-[#0D0D10] px-5 py-3.5 flex items-center justify-between text-xs text-[#9E9AA0]">
            <span>
              Page <strong className="text-[#F9F8F6]">{meta.page}</strong> of{' '}
              <strong className="text-[#F9F8F6]">{meta.totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!meta.hasPrevPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 px-3 rounded-lg border border-white/10 bg-[#141418] text-[#E4E0D8] disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!meta.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 px-3 rounded-lg border border-white/10 bg-[#141418] text-[#E4E0D8] disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Studio Details + Gallery Modal */}
      <StudioDetailsModal
        studio={detailsStudio}
        open={Boolean(detailsStudio)}
        onClose={() => setDetailsStudio(null)}
      />

      {/* Studio Status Moderation Modal */}
      <Dialog
        open={Boolean(studioStatusModal)}
        onOpenChange={(open) => {
          if (!open) setStudioStatusModal(null);
        }}
      >
        <DialogContent className="sm:max-w-[460px] rounded-3xl border border-white/12 bg-[#121216] p-6 text-[#F9F8F6] space-y-4">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-[#F9F8F6]">
              {studioStatusModal?.nextStatus === 'APPROVED'
                ? 'Approve Studio Listing'
                : studioStatusModal?.nextStatus === 'SUSPENDED'
                  ? 'Suspend Studio Listing'
                  : 'Reject Studio Listing'}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#9E9AA0] mt-1">
              Studio: <strong className="text-[#F9F8F6]">{studioStatusModal?.studio.name}</strong>
            </DialogDescription>
          </DialogHeader>

          {studioStatusModal?.nextStatus === 'REJECTED' && (
            <div className="space-y-1.5">
              <label htmlFor="studio-reject-reason" className="text-xs font-medium text-[#D4D1CB]">
                Rejection reason <span className="text-rose-400">*</span>
              </label>
              <textarea
                id="studio-reject-reason"
                rows={3}
                value={studioReason}
                onChange={(e) => setStudioReason(e.target.value)}
                placeholder="Explain what needs to be fixed before approval..."
                className="w-full rounded-xl bg-[#09090B] border border-white/12 p-3 text-sm text-[#F9F8F6] focus:outline-none focus:border-rose-400 resize-none"
              />
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setStudioStatusModal(null)}
              className="h-9 px-4 rounded-xl border border-white/12 text-xs font-medium text-[#D4D1CB] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={updateStudioStatusMutation.isPending}
              onClick={handleConfirmStudioStatus}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {updateStudioStatusMutation.isPending && (
                <LensoraLoader size="xs" tone="current" />
              )}
              <span>Confirm</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Specific Room Block / Unblock Modal */}
      <Dialog
        open={Boolean(roomBlockModal)}
        onOpenChange={(open) => {
          if (!open) setRoomBlockModal(null);
        }}
      >
        <DialogContent className="sm:max-w-[460px] rounded-3xl border border-white/12 bg-[#121216] p-6 text-[#F9F8F6] space-y-4">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-[#F9F8F6]">
              {roomBlockModal?.isBlocked ? 'Block Specific Studio Room' : 'Unblock Studio Room'}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#9E9AA0] mt-1 leading-relaxed">
              {roomBlockModal?.isBlocked
                ? `Blocking "${roomBlockModal.room.name}" (${roomBlockModal.studioName}) prevents the owner from re-activating it and hides it from creator bookings.`
                : `Unblocking "${roomBlockModal?.room.name}" restores owner control and room availability.`}
            </DialogDescription>
          </DialogHeader>

          {roomBlockModal?.isBlocked && (
            <div className="space-y-1.5">
              <label htmlFor="room-block-reason" className="text-xs font-medium text-[#D4D1CB]">
                Reason for blocking room <span className="text-rose-400">*</span>
              </label>
              <textarea
                id="room-block-reason"
                rows={3}
                value={roomBlockReason}
                onChange={(e) => setRoomBlockReason(e.target.value)}
                placeholder="e.g. Equipment safety inspection required or policy violation..."
                className="w-full rounded-xl bg-[#09090B] border border-white/12 p-3 text-sm text-[#F9F8F6] focus:outline-none focus:border-rose-400 resize-none"
              />
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setRoomBlockModal(null)}
              className="h-9 px-4 rounded-xl border border-white/12 text-xs font-medium text-[#D4D1CB] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={blockRoomMutation.isPending}
              onClick={handleConfirmRoomBlock}
              className={cn(
                'inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50',
                roomBlockModal?.isBlocked
                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-[#09090B]'
              )}
            >
              {blockRoomMutation.isPending && <LensoraLoader size="xs" tone="current" />}
              <span>{roomBlockModal?.isBlocked ? 'Confirm Block Room' : 'Unblock Room'}</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
