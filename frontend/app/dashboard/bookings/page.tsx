'use client';

import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Download,
  MapPin,
  Search,
  XCircle,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useState } from 'react';
import { toast } from 'sonner';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCurrentUser } from '@/hooks/use-auth';
import {
  useAdminBookings,
  useCancelBooking,
  useCreateCheckoutSession,
  useDownloadBookingReceipt,
  useMyBookings,
  useOwnerBookings,
  useVerifyCheckoutSession,
} from '@/hooks/use-bookings';
import { cn } from '@/lib/utils';
import type { BookingRecord, BookingStatus } from '@/types/booking';

const STATUS_STYLE: Record<BookingStatus, string> = {
  PENDING: 'border-amber-400/35 bg-amber-400/12 text-amber-200',
  CONFIRMED: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
  CHECKED_IN: 'border-sky-500/35 bg-sky-500/12 text-sky-200',
  COMPLETED: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200',
  CANCELLED: 'border-rose-500/35 bg-rose-500/12 text-rose-200',
  EXPIRED: 'border-[#292929] bg-[#171717] text-[#A3A3A3]',
};

function BookingsContent() {
  const searchParams = useSearchParams();
  const { data: user, isLoading: meLoading } = useCurrentUser();
  const isOwner = user?.role === 'STUDIO_OWNER';
  const isAdmin = user?.role === 'ADMIN';

  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const verifySessionMutation = useVerifyCheckoutSession();
  const createCheckoutMutation = useCreateCheckoutSession();
  const cancelMutation = useCancelBooking();
  const receiptMutation = useDownloadBookingReceipt();

  const checkoutState = searchParams.get('checkout');
  const checkoutBookingId = searchParams.get('bookingId');
  const checkoutSessionId = searchParams.get('session_id');

  useEffect(() => {
    if (
      checkoutState === 'success' &&
      checkoutBookingId &&
      checkoutSessionId &&
      !verifySessionMutation.isPending &&
      !verifySessionMutation.isSuccess
    ) {
      verifySessionMutation
        .mutateAsync({ bookingId: checkoutBookingId, sessionId: checkoutSessionId })
        .then(() => {
          toast.success('Payment verified and booking confirmed!');
        })
        .catch(() => undefined);
    } else if (checkoutState === 'cancelled') {
      toast.info(
        'Stripe checkout was cancelled. You can safely pay this pending booking later if its slots remain available.'
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutState, checkoutBookingId, checkoutSessionId]);

  const queryParams = {
    status: statusFilter || undefined,
    searchTerm: searchTerm.trim() || undefined,
    page,
    limit: 10,
  };

  const creatorQuery = useMyBookings(queryParams, {
    enabled: Boolean(user && !isOwner && !isAdmin),
  });
  const ownerQuery = useOwnerBookings(queryParams, { enabled: Boolean(user && isOwner) });
  const adminQuery = useAdminBookings(queryParams, { enabled: Boolean(user && isAdmin) });

  const activeQuery = isAdmin ? adminQuery : isOwner ? ownerQuery : creatorQuery;
  const bookings = activeQuery.data?.data ?? [];
  const meta = activeQuery.data?.meta;

  const handleCompletePayment = async (bookingId: string) => {
    try {
      const res = await createCheckoutMutation.mutateAsync(bookingId);
      window.location.assign(res.checkoutUrl);
    } catch {
      // Handled by Axios interceptor
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || cancelReason.trim().length < 3) {
      toast.error('Please enter a short cancellation reason.');
      return;
    }
    try {
      await cancelMutation.mutateAsync({
        bookingId: cancelTarget.id,
        reason: cancelReason.trim(),
      });
      toast.success(`Booking ${cancelTarget.bookingReference} cancelled.`);
      setCancelTarget(null);
      setCancelReason('');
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
          label="Loading bookings workspace..."
          description="Fetching your sessions and payment status"
        />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[2px] w-7 bg-[#FF6B2C] rounded-full" />
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#A3A3A3]">
              {isAdmin ? 'Platform Oversight' : isOwner ? 'Studio Reservations' : 'My Reservations'}
            </span>
          </div>
          <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em] text-[#FAFAFA]">
            {isAdmin
              ? 'All Platform Bookings'
              : isOwner
                ? 'Studio Bookings'
                : 'Booking History & Receipts'}
          </h1>
          <p className="text-sm text-[#A3A3A3]">
            All session dates and hours are displayed in Asia/Dhaka; amounts are USD.
          </p>
        </div>

        <Link
          href="/explore"
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-xs font-semibold self-start sm:self-auto"
        >
          Browse Studios
        </Link>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-[#292929] bg-[#171717] p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search booking ref, studio or room..."
            className="w-full h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] pl-9 pr-3 text-xs text-[#FAFAFA] placeholder:text-[#737373] focus:outline-none focus:border-[#FF6B2C]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as BookingStatus | '');
            setPage(1);
          }}
          aria-label="Filter bookings by status"
          className="h-10 rounded-xl bg-[#0D0D0D] border border-[#292929] px-3 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C] cursor-pointer"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending Payment</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="EXPIRED">Expired</option>
        </select>
      </div>

      {/* Bookings List */}
      {activeQuery.isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl border border-[#292929] bg-[#171717] animate-pulse"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-[#292929] bg-[#171717] p-12 text-center space-y-3">
          <CalendarDays className="h-8 w-8 text-[#FF6B2C] mx-auto" />
          <h2 className="text-base font-semibold text-[#FAFAFA]">No bookings found</h2>
          <p className="text-xs text-[#A3A3A3] max-w-md mx-auto">
            {isOwner
              ? 'Confirmed creator reservations for your studios will appear here.'
              : 'Explore Dhaka studios, save a pending booking, and pay when the slots are still available.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const paid = booking.payments.some((p) => p.status === 'PAID');
            const canDownloadReceipt =
              paid || ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'].includes(booking.status);
            const canPay = booking.status === 'PENDING' && booking.creatorId === user?.id;
            const canCancel = booking.status === 'PENDING' || booking.status === 'CONFIRMED';

            return (
              <div
                key={booking.id}
                className="rounded-2xl border border-[#292929] bg-[#171717] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#FF6B2C]">
                      {booking.bookingReference}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                        STATUS_STYLE[booking.status]
                      )}
                    >
                      {booking.status}
                    </span>
                    {paid && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Paid
                      </span>
                    )}
                  </div>

                  <div>
                    <Link
                      href={`/studios/${booking.room.studio.slug}`}
                      className="text-base font-semibold text-[#FAFAFA] hover:text-[#FF6B2C] transition-colors"
                    >
                      {booking.room.studio.name} — {booking.room.name}
                    </Link>
                    <p className="text-xs text-[#A3A3A3] flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#FF6B2C]" />
                        {booking.room.studio.area}, Dhaka
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock3 className="h-3.5 w-3.5 text-[#FF6B2C]" />
                        {booking.dhakaDate} · {booking.dhakaTimeRange} ({booking.duration} hr
                        {booking.duration === 1 ? '' : 's'})
                      </span>
                    </p>
                    {(isOwner || isAdmin) && (
                      <p className="text-xs text-[#A3A3A3] mt-1">
                        Creator:{' '}
                        <strong className="text-[#FAFAFA]">{booking.creator.fullName}</strong> (
                        {booking.creator.email})
                      </p>
                    )}
                    {booking.equipmentSummary !== 'None' && (
                      <p className="text-xs text-[#A3A3A3] mt-1">
                        Equipment: {booking.equipmentSummary}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-3 shrink-0">
                  <p className="text-lg font-bold text-[#FAFAFA] tabular-nums">
                    {booking.totalFormatted}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    {canPay && (
                      <button
                        type="button"
                        disabled={createCheckoutMutation.isPending}
                        onClick={() => handleCompletePayment(booking.id)}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#FF6B2C] hover:bg-[#FF8049] text-[#0D0D0D] text-xs font-semibold cursor-pointer"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Complete Payment
                      </button>
                    )}

                    {canDownloadReceipt && (
                      <button
                        type="button"
                        disabled={receiptMutation.isPending}
                        onClick={() =>
                          receiptMutation.mutate({
                            bookingId: booking.id,
                            reference: booking.bookingReference,
                          })
                        }
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#292929] bg-[#0D0D0D] hover:border-[#FF6B2C]/60 text-xs font-medium text-[#FAFAFA] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5 text-[#FF6B2C]" />
                        PDF Receipt
                      </button>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(booking)}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={!meta.hasPrevPage}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-9 px-3 rounded-xl border border-[#292929] bg-[#171717] text-xs disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <span className="text-xs text-[#A3A3A3]">
            Page {meta.page} of {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={!meta.hasNextPage}
            onClick={() => setPage((p) => p + 1)}
            className="h-9 px-3 rounded-xl border border-[#292929] bg-[#171717] text-xs disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}

      {/* Cancel Dialog */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl border border-[#292929] bg-[#171717] text-[#FAFAFA]">
          <DialogHeader>
            <DialogTitle>Cancel Booking {cancelTarget?.bookingReference}</DialogTitle>
            <DialogDescription className="text-xs text-[#A3A3A3]">
              Pending bookings do not reserve inventory. Confirmed slots are released when
              cancellation is allowed.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmCancel} className="space-y-4">
            <textarea
              rows={3}
              required
              minLength={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancellation (e.g. schedule change)..."
              className="w-full rounded-xl bg-[#0D0D0D] border border-[#292929] p-3 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FF6B2C]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="h-9 px-4 rounded-xl border border-[#292929] text-xs cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="submit"
                disabled={cancelMutation.isPending}
                className="h-9 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-[#0D0D0D] text-xs font-semibold cursor-pointer"
              >
                {cancelMutation.isPending ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function DashboardBookingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[55vh] flex items-center justify-center">
          <LensoraLoader layout="stacked" size="lg" tone="brand" label="Loading bookings..." />
        </div>
      }
    >
      <BookingsContent />
    </Suspense>
  );
}
