'use client';

import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock3,
  RefreshCw,
  Search,
  ShieldAlert,
  WalletCards,
  XCircle,
} from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCurrentUser } from '@/hooks/use-auth';
import { useAdminWithdrawals, useReviewWithdrawal } from '@/hooks/use-wallet';
import { getApiErrorMessage } from '@/lib/api-error';
import { cn } from '@/lib/utils';
import type { AdminWithdrawal, WithdrawalStatus } from '@/types/wallet';

const money = (v: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100);

const formatDhakaDate = (iso: string): string => {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

const STATUS_STYLES: Record<WithdrawalStatus, string> = {
  PENDING: 'border-amber-400/30 bg-amber-400/10 text-amber-200',
  APPROVED: 'border-sky-400/30 bg-sky-400/10 text-sky-200',
  REJECTED: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
  PAID: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  CANCELLED: 'border-white/15 bg-white/[0.05] text-[#A3A3A3]',
};

const STATUS_TABS: { label: string; value: WithdrawalStatus | '' }[] = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Paid', value: 'PAID' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'All', value: '' },
];

type ReviewAction = 'APPROVE' | 'REJECT' | 'PAID';

const ACTION_COPY: Record<
  ReviewAction,
  { title: string; description: string; confirmLabel: string; buttonClass: string }
> = {
  APPROVE: {
    title: 'Approve withdrawal request',
    description:
      'Approval confirms the request is valid. Funds stay reserved until you mark the payout as paid.',
    confirmLabel: 'Approve request',
    buttonClass: 'bg-[#F26716] hover:bg-[#FF7828] text-[#09090B]',
  },
  REJECT: {
    title: 'Reject withdrawal request',
    description:
      'The reserved amount will be returned to the owner’s available wallet balance automatically.',
    confirmLabel: 'Reject & refund wallet',
    buttonClass: 'bg-rose-500 hover:bg-rose-400 text-white',
  },
  PAID: {
    title: 'Mark withdrawal as paid',
    description:
      'Confirm that the payout has been sent. Reserved funds will move to the owner’s withdrawn total.',
    confirmLabel: 'Mark as paid',
    buttonClass: 'bg-emerald-500 hover:bg-emerald-400 text-[#09090B]',
  },
};

export default function AdminWithdrawalsPage() {
  const { data: user, isLoading: meLoading } = useCurrentUser();
  const isAdmin = user?.role === 'ADMIN';

  const [statusFilter, setStatusFilter] = useState<WithdrawalStatus | ''>('PENDING');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [reviewTarget, setReviewTarget] = useState<{
    withdrawal: AdminWithdrawal;
    action: ReviewAction;
  } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [dialogError, setDialogError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, isLoading, isError, error, isFetching, refetch } = useAdminWithdrawals(
    {
      status: statusFilter || undefined,
      searchTerm: debouncedSearch || undefined,
      page,
      limit: 10,
    },
    { enabled: isAdmin }
  );

  const reviewMutation = useReviewWithdrawal();

  const openReview = (withdrawal: AdminWithdrawal, action: ReviewAction) => {
    setReviewTarget({ withdrawal, action });
    setReviewNote(action === 'REJECT' ? withdrawal.rejectionReason ?? '' : '');
    setTransferReference('');
    setDialogError(null);
  };

  const closeReview = () => {
    if (reviewMutation.isPending) return;
    setReviewTarget(null);
    setReviewNote('');
    setTransferReference('');
    setDialogError(null);
  };

  const confirmReview = async () => {
    if (!reviewTarget) return;
    const { withdrawal, action } = reviewTarget;
    if (action === 'REJECT' && reviewNote.trim().length < 5) {
      setDialogError('Please enter a rejection reason (at least 5 characters).');
      return;
    }
    try {
      await reviewMutation.mutateAsync({
        withdrawalId: withdrawal.id,
        action,
        note: action === 'REJECT' ? reviewNote.trim() : reviewNote.trim() || undefined,
        transferReference: action === 'PAID' ? transferReference.trim() || undefined : undefined,
      });
      const successMessage =
        action === 'APPROVE'
          ? `Withdrawal of ${money(withdrawal.amount)} approved.`
          : action === 'REJECT'
            ? `Withdrawal rejected and ${money(withdrawal.amount)} returned to the owner wallet.`
            : `Withdrawal of ${money(withdrawal.amount)} marked as paid.`;
      toast.success(successMessage);
      closeReview();
    } catch (reviewError) {
      const message = getApiErrorMessage(reviewError, 'Could not update this withdrawal request.');
      setDialogError(message);
      toast.error(message);
    }
  };

  if (meLoading) {
    return (
      <div className="min-h-[55vh] flex items-center justify-center">
        <LensoraLoader
          layout="stacked"
          size="lg"
          tone="brand"
          label="Loading withdrawal requests..."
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
          Only Lensora Administrators can review owner withdrawal requests.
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

  const withdrawals = data?.withdrawals ?? [];
  const stats = data?.stats;
  const meta = data?.meta;
  const actionCopy = reviewTarget ? ACTION_COPY[reviewTarget.action] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[2px] w-7 bg-[#F26716] rounded-full" />
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B4B0A8]">
              Platform finance
            </span>
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[#FAFAFA]">
            Withdrawal Requests
          </h1>
          <p className="text-sm text-[#9E9AA0]">
            Review owner payout requests, verify bank details, approve or reject, then mark payouts
            as paid once transferred.
          </p>
        </div>

        <button
          type="button"
          disabled={isFetching}
          onClick={() => void refetch()}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-white/12 bg-[#121216] hover:border-white/22 text-xs font-semibold text-[#F9F8F6] cursor-pointer self-start sm:self-auto disabled:opacity-50"
        >
          {isFetching ? (
            <LensoraLoader size="xs" tone="brand" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 text-[#F26716]" />
          )}
          <span>Refresh</span>
        </button>
      </div>

      {stats && (
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {[
            {
              label: 'Pending review',
              value: money(stats.pendingAmount),
              hint: `${stats.pendingCount} request${stats.pendingCount === 1 ? '' : 's'}`,
              icon: Clock3,
              accent: 'text-amber-200 bg-amber-400/10 border-amber-400/25',
            },
            {
              label: 'Approved · awaiting payout',
              value: money(stats.approvedAmount),
              hint: `${stats.approvedCount} request${stats.approvedCount === 1 ? '' : 's'}`,
              icon: Banknote,
              accent: 'text-sky-200 bg-sky-400/10 border-sky-400/25',
            },
            {
              label: 'Paid out',
              value: money(stats.paidAmount),
              hint: `${stats.paidCount} completed payout${stats.paidCount === 1 ? '' : 's'}`,
              icon: CheckCircle2,
              accent: 'text-emerald-200 bg-emerald-500/10 border-emerald-500/25',
            },
            {
              label: 'Rejected & returned',
              value: money(stats.rejectedAmount),
              hint: `${stats.rejectedCount} request${stats.rejectedCount === 1 ? '' : 's'}`,
              icon: XCircle,
              accent: 'text-rose-200 bg-rose-500/10 border-rose-500/25',
            },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-white/10 bg-[#111114]/95 p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.13em] text-[#9E9AA0]">
                  {card.label}
                </p>
                <p className="text-xl font-semibold tabular-nums text-[#F9F8F6] mt-1.5 truncate">
                  {card.value}
                </p>
                <p className="text-[11px] text-[#8E8B94] mt-0.5">{card.hint}</p>
              </div>
              <span
                className={cn(
                  'h-9 w-9 rounded-xl border inline-flex items-center justify-center shrink-0',
                  card.accent
                )}
              >
                <card.icon className="h-4 w-4" />
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-3xl border border-white/10 bg-[#111114]/95 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#121216]/80">
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl bg-[#09090B] border border-white/10">
            {STATUS_TABS.map((tab) => (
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

          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search owner name, email, business or bank..."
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
              label="Loading withdrawal requests..."
              description="Fetching payout details and wallet status"
            />
          </div>
        ) : isError ? (
          <div className="py-14 px-6 text-center space-y-3">
            <AlertCircle className="h-7 w-7 text-rose-400 mx-auto" />
            <p className="text-sm font-medium text-[#F9F8F6]">Could not load withdrawal requests</p>
            <p className="text-xs text-[#9E9AA0] max-w-md mx-auto">
              {getApiErrorMessage(error, 'Please refresh and try again.')}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-white/12 bg-[#141418] text-xs font-semibold text-[#F9F8F6] cursor-pointer disabled:opacity-50"
            >
              {isFetching ? (
                <LensoraLoader size="xs" tone="brand" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-[#F26716]" />
              )}
              <span>Retry</span>
            </button>
          </div>
        ) : withdrawals.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <WalletCards className="h-7 w-7 text-[#52525B] mx-auto" />
            <p className="text-base font-medium text-[#F9F8F6]">No withdrawal requests found</p>
            <p className="text-xs text-[#8E8B94]">
              {debouncedSearch
                ? 'Try a different search term or status filter.'
                : 'New owner payout requests will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[980px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7E7B85]">
                  <th className="py-3 pl-5 pr-3">Owner</th>
                  <th className="py-3 px-3">Amount &amp; wallet</th>
                  <th className="py-3 px-3">Bank / payout details</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Requested</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {withdrawals.map((w) => (
                  <tr key={w.id} className="hover:bg-white/[0.025] align-top">
                    <td className="py-4 pl-5 pr-3">
                      <p className="font-semibold text-sm text-[#F9F8F6]">
                        {w.owner.ownerProfile?.businessName || w.owner.fullName}
                      </p>
                      <p className="text-[11px] text-[#A1A1AA] mt-0.5">{w.owner.fullName}</p>
                      <p className="text-[11px] text-[#8E8B94] break-all">{w.owner.email}</p>
                    </td>
                    <td className="py-4 px-3 whitespace-nowrap">
                      <p className="font-semibold text-sm tabular-nums text-[#F5F2EB]">
                        {money(w.amount)}
                      </p>
                      <p className="text-[11px] text-[#8E8B94] mt-1">
                        Available: {money(w.wallet.availableAmount)}
                      </p>
                      <p className="text-[11px] text-[#8E8B94]">
                        Reserved: {money(w.wallet.reservedAmount)}
                      </p>
                      <p className="text-[11px] text-[#8E8B94]">
                        Withdrawn: {money(w.wallet.withdrawnAmount)}
                      </p>
                    </td>
                    <td className="py-4 px-3 max-w-[300px]">
                      <p className="text-[11px] text-[#D4D1CB] whitespace-pre-wrap break-words bg-[#09090B] border border-white/10 rounded-xl p-2.5">
                        {w.bankDetails}
                      </p>
                    </td>
                    <td className="py-4 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLES[w.status]}`}
                      >
                        {w.status}
                      </span>
                      {w.status === 'REJECTED' && w.rejectionReason && (
                        <p className="text-[11px] text-rose-300 mt-1.5 max-w-[180px] whitespace-normal">
                          {w.rejectionReason}
                        </p>
                      )}
                      {w.status === 'PAID' && w.paidAt && (
                        <p className="text-[11px] text-emerald-300 mt-1.5">
                          Paid {formatDhakaDate(w.paidAt)}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-3 text-[#A1A1AA] whitespace-nowrap">
                      {formatDhakaDate(w.createdAt)}
                      {w.reviewedAt && (
                        <p className="text-[11px] text-[#737373] mt-1">
                          Reviewed {formatDhakaDate(w.reviewedAt)}
                        </p>
                      )}
                    </td>
                    <td className="py-4 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex flex-col items-end gap-1.5">
                        {w.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openReview(w, 'APPROVE')}
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-300 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openReview(w, 'REJECT')}
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                        {w.status === 'APPROVED' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openReview(w, 'PAID')}
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-sky-400/35 bg-sky-400/15 hover:bg-sky-400/25 text-xs font-semibold text-sky-200 cursor-pointer"
                            >
                              <Banknote className="h-3.5 w-3.5" />
                              <span>Mark as paid</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openReview(w, 'REJECT')}
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Reject &amp; refund</span>
                            </button>
                          </>
                        )}
                        {(w.status === 'PAID' ||
                          w.status === 'REJECTED' ||
                          w.status === 'CANCELLED') && (
                          <span className="text-[11px] text-[#737373]">No action needed</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="border-t border-white/10 bg-[#0D0D10] px-5 py-3.5 flex items-center justify-between text-xs text-[#9E9AA0]">
            <span>
              Page <strong className="text-[#F9F8F6]">{meta.page}</strong> of{' '}
              <strong className="text-[#F9F8F6]">{meta.totalPages}</strong> · {meta.total} request
              {meta.total === 1 ? '' : 's'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!meta.hasPrevPage || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 px-3 rounded-lg border border-white/10 bg-[#141418] text-[#E4E0D8] disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!meta.hasNextPage || isFetching}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 px-3 rounded-lg border border-white/10 bg-[#141418] text-[#E4E0D8] disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) closeReview();
        }}
      >
        <DialogContent className="sm:max-w-[480px] rounded-3xl border border-white/12 bg-[#121216] p-6 text-[#F9F8F6] space-y-4">
          {reviewTarget && actionCopy && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg font-semibold text-[#F9F8F6]">
                  {actionCopy.title}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#9E9AA0] mt-1 leading-relaxed">
                  {actionCopy.description}
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-xl border border-white/10 bg-[#09090B] p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#9E9AA0]">Owner</span>
                  <span className="text-[#F9F8F6] font-medium text-right">
                    {reviewTarget.withdrawal.owner.ownerProfile?.businessName ||
                      reviewTarget.withdrawal.owner.fullName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#9E9AA0]">Amount</span>
                  <span className="text-[#F9F8F6] font-semibold tabular-nums">
                    {money(reviewTarget.withdrawal.amount)}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[#9E9AA0] shrink-0">Bank details</span>
                  <span className="text-[#D4D1CB] text-right whitespace-pre-wrap break-words">
                    {reviewTarget.withdrawal.bankDetails}
                  </span>
                </div>
              </div>

              {dialogError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-200 flex items-start gap-2"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{dialogError}</span>
                </div>
              )}

              {reviewTarget.action === 'REJECT' && (
                <div className="space-y-1.5">
                  <label htmlFor="withdraw-reject-note" className="text-xs font-medium text-[#D4D1CB]">
                    Rejection reason <span className="text-rose-400">*</span>
                  </label>
                  <textarea
                    id="withdraw-reject-note"
                    rows={3}
                    value={reviewNote}
                    onChange={(e) => {
                      setReviewNote(e.target.value);
                      setDialogError(null);
                    }}
                    placeholder="Explain why this request is being rejected..."
                    className="w-full rounded-xl bg-[#09090B] border border-white/12 p-3 text-sm text-[#F9F8F6] focus:outline-none focus:border-rose-400 resize-none"
                  />
                  <p className="text-[11px] text-[#8E8B94]">
                    The owner will see this reason in their wallet history.
                  </p>
                </div>
              )}

              {reviewTarget.action === 'PAID' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="withdraw-transfer-ref"
                    className="text-xs font-medium text-[#D4D1CB]"
                  >
                    Transfer reference <span className="text-[#737373]">(optional)</span>
                  </label>
                  <input
                    id="withdraw-transfer-ref"
                    type="text"
                    value={transferReference}
                    onChange={(e) => {
                      setTransferReference(e.target.value);
                      setDialogError(null);
                    }}
                    placeholder="e.g. Bank TXN ID or bKash TrxID"
                    className="w-full h-10 rounded-xl bg-[#09090B] border border-white/12 px-3 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716]"
                  />
                </div>
              )}

              {reviewTarget.action === 'APPROVE' && (
                <div className="space-y-1.5">
                  <label htmlFor="withdraw-approve-note" className="text-xs font-medium text-[#D4D1CB]">
                    Internal note <span className="text-[#737373]">(optional)</span>
                  </label>
                  <input
                    id="withdraw-approve-note"
                    type="text"
                    value={reviewNote}
                    onChange={(e) => {
                      setReviewNote(e.target.value);
                      setDialogError(null);
                    }}
                    placeholder="Optional review note"
                    className="w-full h-10 rounded-xl bg-[#09090B] border border-white/12 px-3 text-sm text-[#F9F8F6] focus:outline-none focus:border-[#F26716]"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeReview}
                  disabled={reviewMutation.isPending}
                  className="h-9 px-4 rounded-xl border border-white/12 text-xs font-medium text-[#D4D1CB] cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={reviewMutation.isPending}
                  onClick={confirmReview}
                  className={cn(
                    'inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50',
                    actionCopy.buttonClass
                  )}
                >
                  {reviewMutation.isPending && <LensoraLoader size="xs" tone="current" />}
                  <span>{reviewMutation.isPending ? 'Updating...' : actionCopy.confirmLabel}</span>
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
