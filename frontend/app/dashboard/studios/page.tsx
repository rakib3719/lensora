'use client';

import {
  Building2,
  CalendarDays,
  CheckCircle2,
  DoorOpen,
  Edit3,
  Eye,
  MapPin,
  Plus,
  Power,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { RoomFormModal } from '@/components/studios/room-form-modal';
import { RoomSlotsModal } from '@/components/studios/room-slots-modal';
import { StudioDetailsModal } from '@/components/studios/studio-details-modal';
import { StudioEditModal } from '@/components/studios/studio-edit-modal';
import {
  formatBdtFromMinor,
  RoomStatusBadge,
  StudioStatusBadge,
  summarizeWeeklySchedule,
} from '@/components/studios/studio-badges';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCurrentUser } from '@/hooks/use-auth';
import {
  useDeleteOwnerRoom,
  useDeleteOwnerStudio,
  useOwnerStudios,
  useUpdateOwnerRoom,
  useUpdateOwnerStudio,
} from '@/hooks/use-studios';
import { cn } from '@/lib/utils';
import type { StudioItem, StudioRoomItem, StudioStatus } from '@/types/studio';

export default function OwnerStudiosPage() {
  const { data: user, isLoading: meLoading } = useCurrentUser();
  const isOwner = user?.role === 'STUDIO_OWNER';
  const isApprovedOwner = isOwner && user?.ownerProfile?.verificationStatus === 'APPROVED';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudioStatus | ''>('');
  const [page, setPage] = useState(1);

  // Modals
  const [detailsStudio, setDetailsStudio] = useState<StudioItem | null>(null);
  const [editStudio, setEditStudio] = useState<StudioItem | null>(null);
  const [slotsTarget, setSlotsTarget] = useState<{
    studioId: string;
    roomId: string;
    roomName: string;
  } | null>(null);
  const [roomFormTarget, setRoomFormTarget] = useState<{
    studioId: string;
    room: StudioRoomItem | null;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: 'studio'; studio: StudioItem }
    | { type: 'room'; studioId: string; room: StudioRoomItem }
    | null
  >(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, isLoading, isFetching, refetch } = useOwnerStudios(
    {
      searchTerm: debouncedSearch || undefined,
      status: statusFilter || undefined,
      page,
      limit: 10,
    },
    { enabled: isApprovedOwner }
  );

  const updateStudioMutation = useUpdateOwnerStudio();
  const deleteStudioMutation = useDeleteOwnerStudio();
  const updateRoomMutation = useUpdateOwnerRoom();
  const deleteRoomMutation = useDeleteOwnerRoom();

  const handleToggleRoomActive = async (studioId: string, room: StudioRoomItem) => {
    try {
      await updateRoomMutation.mutateAsync({
        studioId,
        roomId: room.id,
        payload: { isActive: !room.isActive },
      });
      toast.success(
        room.isActive ? `${room.name} set to Inactive.` : `${room.name} is now Active.`
      );
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleToggleStudioStatus = async (studio: StudioItem, nextStatus: 'DRAFT' | 'PENDING') => {
    try {
      await updateStudioMutation.mutateAsync({
        studioId: studio.id,
        payload: { status: nextStatus },
      });
      toast.success(
        nextStatus === 'PENDING'
          ? `${studio.name} submitted for Admin approval.`
          : `${studio.name} moved to Draft.`
      );
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'studio') {
        await deleteStudioMutation.mutateAsync(deleteTarget.studio.id);
        toast.success(`${deleteTarget.studio.name} deleted.`);
      } else {
        await deleteRoomMutation.mutateAsync({
          studioId: deleteTarget.studioId,
          roomId: deleteTarget.room.id,
        });
        toast.success(`${deleteTarget.room.name} deleted.`);
      }
      setDeleteTarget(null);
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
          label="Loading your studio workspace..."
          description="Fetching your studios and rooms"
        />
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="max-w-lg mx-auto mt-12 rounded-3xl border border-rose-500/25 bg-[#111114] p-8 text-center space-y-4">
        <ShieldAlert className="h-8 w-8 text-rose-400 mx-auto" />
        <h1 className="text-xl font-semibold text-[#F9F8F6]">Studio Owner Access Only</h1>
        <p className="text-sm text-[#A1A1AA]">
          This workspace is for Studio Owners to manage their studios, rooms, and hourly slots.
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

  if (!isApprovedOwner) {
    const status = user.ownerProfile?.verificationStatus ?? 'PENDING';
    return (
      <div className="max-w-xl mx-auto mt-12 rounded-3xl border border-amber-400/30 bg-[#111114] p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15 border border-amber-400/30 text-amber-300">
          <Building2 className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-semibold text-[#F9F8F6]">
          Studio Owner Approval {status === 'REJECTED' ? 'Rejected' : 'Pending'}
        </h1>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          {status === 'REJECTED'
            ? user.ownerProfile?.rejectionReason ||
              'Your studio owner application was rejected. Update your business details in Profile and contact an Admin.'
            : 'Once a Lensora Administrator approves your Studio Owner profile, you can create studios, add rooms, upload Cloudflare R2 photos, and manage hourly slot availability.'}
        </p>
        <Link
          href="/dashboard/profile"
          className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-sm font-semibold"
        >
          Review Business Details in Profile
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
              Studio Owner Console
            </span>
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[#FAFAFA]">
            My Studios &amp; Rooms
          </h1>
          <p className="text-sm text-[#A3A3A3]">
            Add studios, manage room rates, upload R2 photos, and control weekly off-days and
            unavailable hourly slots.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border border-[#292929] bg-[#171717] hover:border-[#404040] text-xs font-semibold text-[#FAFAFA] cursor-pointer"
          >
            {isFetching ? (
              <LensoraLoader size="xs" tone="brand" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-[#FF6B2C]" />
            )}
            <span>Refresh</span>
          </button>
          <Link
            href="/dashboard/studios/new"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-xs font-semibold transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Add Studio / Room</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              label: 'My Studios',
              value: stats.totalStudios,
              sub: `${stats.approvedStudios} approved · ${stats.pendingStudios} pending`,
              icon: Building2,
              accent: 'text-[#F26716] bg-[#F26716]/14 border-[#F26716]/30',
            },
            {
              label: 'Total Rooms',
              value: stats.totalRooms,
              sub: 'Bookable studio rooms',
              icon: DoorOpen,
              accent: 'text-[#F5F2EB] bg-white/[0.06] border-white/15',
            },
            {
              label: 'Active Rooms',
              value: stats.activeRooms,
              sub: 'Ready for hourly slots',
              icon: CheckCircle2,
              accent: 'text-emerald-400 bg-emerald-500/12 border-emerald-500/25',
            },
            {
              label: 'Blocked Rooms',
              value: stats.blockedRooms ?? 0,
              sub: `${stats.upcomingBookings ?? 0} upcoming booking${stats.upcomingBookings === 1 ? '' : 's'}`,
              icon: ShieldAlert,
              accent: 'text-rose-400 bg-rose-500/12 border-rose-500/25',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-white/10 bg-[#111114]/95 p-5 flex items-center justify-between"
              >
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E9AA0]">
                    {card.label}
                  </p>
                  <p className="text-2xl font-semibold tabular-nums text-[#F9F8F6] mt-1.5">
                    {card.value}
                  </p>
                  <p className="text-[11px] text-[#7E7B85] mt-1">{card.sub}</p>
                </div>
                <span
                  className={cn(
                    'h-10 w-10 rounded-xl border inline-flex items-center justify-center',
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

      {/* Search & Status Filter Bar */}
      <div className="rounded-3xl border border-white/10 bg-[#111114]/95 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#121216]/80">
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl bg-[#09090B] border border-white/10">
            {[
              { label: 'All', value: '' as const },
              { label: 'Approved', value: 'APPROVED' as const },
              { label: 'Pending', value: 'PENDING' as const },
              { label: 'Draft', value: 'DRAFT' as const },
              { label: 'Rejected', value: 'REJECTED' as const },
              { label: 'Suspended', value: 'SUSPENDED' as const },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer',
                  statusFilter === tab.value
                    ? 'bg-[#F26716] text-[#09090B] font-semibold'
                    : 'text-[#A1A1AA] hover:text-[#F9F8F6]'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search studio, area, or room..."
              className="w-full h-10 rounded-xl bg-[#09090B] border border-white/10 pl-10 pr-3 text-sm text-[#F9F8F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#F26716]"
            />
          </div>
        </div>

        {/* Studios & Rooms Table */}
        {isLoading ? (
          <div className="py-16 flex items-center justify-center">
            <LensoraLoader
              layout="stacked"
              size="lg"
              tone="brand"
              label="Loading your studios..."
              description="Gathering rooms, slots and review status"
            />
          </div>
        ) : studios.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F26716]/12 border border-[#F26716]/30 text-[#F26716]">
              <Building2 className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#F9F8F6]">No studios listed yet</h2>
              <p className="text-xs text-[#8E8B94] max-w-sm mx-auto">
                Create your first Dhaka studio with room pricing, photos, and hourly slot
                availability.
              </p>
            </div>
            <Link
              href="/dashboard/studios/new"
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#F26716] hover:bg-[#FF7828] text-[#09090B] text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>Add Your First Studio</span>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {studios.map((studio) => (
              <div key={studio.id} className="p-5 sm:p-6 space-y-4">
                {/* Studio Header Row */}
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
                        <h2 className="text-base font-semibold text-[#F9F8F6] truncate">
                          {studio.name}
                        </h2>
                        <StudioStatusBadge status={studio.status} />
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-[#C8C4BC]">
                          {studio.category.name}
                        </span>
                      </div>
                      <p className="text-xs text-[#9E9AA0] flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#F26716] shrink-0" />
                        <span>
                          {studio.address} · {studio.area}, {studio.city}
                        </span>
                      </p>
                      {studio.status === 'REJECTED' && studio.rejectionReason && (
                        <p className="text-xs text-rose-300 pt-0.5">
                          Rejection reason: {studio.rejectionReason}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Studio-Level Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDetailsStudio(studio)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-white/12 bg-white/[0.04] hover:border-white/25 text-xs font-medium text-[#E4E0D8] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#FF6B2C]" />
                      <span>Details ({studio.images.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditStudio(studio)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-white/12 bg-white/[0.04] hover:border-white/25 text-xs font-medium text-[#E4E0D8] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-[#FF6B2C]" />
                      <span>Edit Studio</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRoomFormTarget({ studioId: studio.id, room: null })}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#FF6B2C]/35 bg-[#FF6B2C]/12 hover:bg-[#FF6B2C]/22 text-xs font-semibold text-[#FFB07C] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Room</span>
                    </button>

                    {(studio.status === 'DRAFT' || studio.status === 'REJECTED') && (
                      <button
                        type="button"
                        onClick={() => handleToggleStudioStatus(studio, 'PENDING')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-amber-400/35 bg-amber-400/10 hover:bg-amber-400/20 text-xs font-medium text-amber-200 cursor-pointer"
                      >
                        <Send className="h-3 w-3" />
                        <span>Submit Pending</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'studio', studio })}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                {/* Mobile Room Cards (< md) */}
                <div className="grid gap-3 md:hidden">
                  {studio.rooms.map((room) => (
                    <div
                      key={room.id}
                      className="rounded-2xl border border-[#292929] bg-[#0D0D0D] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm text-[#FAFAFA]">{room.name}</p>
                          <p className="text-xs text-[#A3A3A3] mt-0.5">
                            {formatBdtFromMinor(room.hourlyRate, room.currency)}/hr · Up to{' '}
                            {room.capacity}
                          </p>
                        </div>
                        <RoomStatusBadge
                          isActive={room.isActive}
                          isBlockedByAdmin={room.isBlockedByAdmin}
                        />
                      </div>
                      <p className="text-[11px] text-[#A3A3A3]">
                        {summarizeWeeklySchedule(room.availabilityRules)}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setSlotsTarget({
                              studioId: studio.id,
                              roomId: room.id,
                              roomName: room.name,
                            })
                          }
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#292929] bg-[#171717] text-xs font-medium text-[#FAFAFA] cursor-pointer"
                        >
                          <CalendarDays className="h-3.5 w-3.5 text-[#FF6B2C]" />
                          <span>Slots</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRoomFormTarget({ studioId: studio.id, room })}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#292929] bg-[#171717] text-xs text-[#D4D4D4] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={room.isBlockedByAdmin || updateRoomMutation.isPending}
                          onClick={() => handleToggleRoomActive(studio.id, room)}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#292929] bg-[#171717] text-xs text-[#D4D4D4] disabled:opacity-40 cursor-pointer"
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>{room.isActive ? 'Pause' : 'Activate'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Rooms Table inside Studio */}
                <div className="hidden md:block rounded-2xl border border-white/10 bg-[#0B0B0E] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7E7B85]">
                        <th className="py-3 pl-4 pr-3">Room</th>
                        <th className="py-3 px-3">Rate / Hr</th>
                        <th className="py-3 px-3">Capacity</th>
                        <th className="py-3 px-3">Weekly Schedule</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 pl-3 pr-4 text-right">Room Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {studio.rooms.map((room) => (
                        <tr key={room.id} className="hover:bg-white/[0.025] transition-colors">
                          <td className="py-3.5 pl-4 pr-3">
                            <p className="font-semibold text-sm text-[#F9F8F6]">{room.name}</p>
                            {room.isBlockedByAdmin && room.adminBlockReason && (
                              <p className="text-[11px] text-rose-300 mt-0.5">
                                Admin block: {room.adminBlockReason}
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
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setSlotsTarget({
                                    studioId: studio.id,
                                    roomId: room.id,
                                    roomName: room.name,
                                  })
                                }
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-white/12 bg-white/[0.04] hover:border-[#F26716]/45 text-[#F9F8F6] font-medium cursor-pointer"
                              >
                                <CalendarDays className="h-3.5 w-3.5 text-[#F26716]" />
                                <span>Slots</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setRoomFormTarget({ studioId: studio.id, room })}
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-white/12 bg-white/[0.04] hover:border-white/25 text-[#D4D1CB] cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                disabled={room.isBlockedByAdmin || updateRoomMutation.isPending}
                                title={
                                  room.isBlockedByAdmin
                                    ? 'Blocked by Admin — cannot be toggled by owner'
                                    : room.isActive
                                      ? 'Set Inactive'
                                      : 'Set Active'
                                }
                                onClick={() => handleToggleRoomActive(studio.id, room)}
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-white/12 bg-white/[0.04] hover:border-white/25 text-[#D4D1CB] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <Power className="h-3.5 w-3.5" />
                                <span>{room.isActive ? 'Pause' : 'Activate'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({ type: 'room', studioId: studio.id, room })
                                }
                                aria-label={`Delete ${room.name}`}
                                className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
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

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="border-t border-white/10 bg-[#0D0D10] px-5 py-3.5 flex items-center justify-between text-xs text-[#9E9AA0]">
            <span>
              Page <strong className="text-[#F9F8F6]">{meta.page}</strong> of{' '}
              <strong className="text-[#F9F8F6]">{meta.totalPages}</strong> ({meta.total} studios)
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

      {/* Interactive Slot Availability Modal */}
      <RoomSlotsModal
        key={slotsTarget ? `${slotsTarget.roomId}` : 'slots-closed'}
        studioId={slotsTarget?.studioId ?? null}
        roomId={slotsTarget?.roomId ?? null}
        roomName={slotsTarget?.roomName ?? ''}
        open={Boolean(slotsTarget)}
        onOpenChange={(open) => {
          if (!open) setSlotsTarget(null);
        }}
      />

      {/* Studio Details + Gallery Modal */}
      <StudioDetailsModal
        studio={detailsStudio}
        open={Boolean(detailsStudio)}
        onClose={() => setDetailsStudio(null)}
      />

      {/* Edit Studio Modal */}
      <StudioEditModal
        key={editStudio?.id ?? 'studio-edit-closed'}
        studio={editStudio}
        open={Boolean(editStudio)}
        onOpenChange={(open) => {
          if (!open) setEditStudio(null);
        }}
      />

      {/* Add / Edit Room Modal */}
      <RoomFormModal
        key={
          roomFormTarget
            ? `${roomFormTarget.studioId}-${roomFormTarget.room?.id ?? 'new'}`
            : 'room-closed'
        }
        studioId={roomFormTarget?.studioId ?? null}
        room={roomFormTarget?.room ?? null}
        open={Boolean(roomFormTarget)}
        onOpenChange={(open) => {
          if (!open) setRoomFormTarget(null);
        }}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[420px] rounded-3xl border border-white/12 bg-[#121216] p-6 text-[#F9F8F6]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-[#F9F8F6]">
              {deleteTarget?.type === 'studio' ? 'Delete Studio?' : 'Delete Studio Room?'}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#9E9AA0] mt-1 leading-relaxed">
              {deleteTarget?.type === 'studio'
                ? `This will archive "${deleteTarget.studio.name}" and remove its uploaded gallery photos from Cloudflare R2.`
                : deleteTarget?.type === 'room'
                  ? `This will permanently delete "${deleteTarget.room.name}" and its unused slots.`
                  : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2.5 pt-3">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="h-9 px-4 rounded-xl border border-white/12 text-xs font-medium text-[#D4D1CB] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleteStudioMutation.isPending || deleteRoomMutation.isPending}
              onClick={handleConfirmDelete}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {(deleteStudioMutation.isPending || deleteRoomMutation.isPending) && (
                <LensoraLoader size="xs" tone="current" />
              )}
              <span>Confirm Delete</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
