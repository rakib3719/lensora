'use client';

import {
  AlertCircle,
  ArrowDownToLine,
  Clock3,
  Landmark,
  RefreshCw,
  WalletCards,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import { useRequestWithdrawal, useWallet } from '@/hooks/use-wallet';
import { getApiErrorMessage } from '@/lib/api-error';
import type { WithdrawalStatus } from '@/types/wallet';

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

const TRANSACTION_LABELS: Record<string, string> = {
  BOOKING_EARNING: 'Booking earning',
  REFUND_DEBIT: 'Refund debit',
  WITHDRAWAL_RESERVED: 'Withdrawal reserved',
  WITHDRAWAL_RELEASED: 'Withdrawal returned',
  WITHDRAWAL_PAID: 'Withdrawal paid',
};

type FormErrors = {
  amount?: string;
  bankDetails?: string;
};

export default function WalletPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useWallet();
  const request = useRequestWithdrawal();
  const [amount, setAmount] = useState('');
  const [bankDetails, setBankDetails] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const availableAmount = data?.wallet.availableAmount ?? 0;
  const pendingWithdrawals = useMemo(
    () => (data?.withdrawals ?? []).filter((item) => item.status === 'PENDING'),
    [data?.withdrawals]
  );

  if (isLoading) {
    return (
      <div className="py-24 flex justify-center">
        <LensoraLoader
          layout="stacked"
          size="lg"
          tone="brand"
          label="Loading wallet..."
          description="Fetching your available balance and withdrawal history"
        />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="max-w-lg mx-auto mt-12 rounded-3xl border border-rose-500/25 bg-[#111114] p-8 text-center space-y-4">
        <AlertCircle className="h-8 w-8 text-rose-400 mx-auto" />
        <h1 className="text-xl font-semibold text-[#FAFAFA]">Wallet could not be loaded</h1>
        <p className="text-sm text-[#A3A3A3]">
          {getApiErrorMessage(error, 'Please refresh and try again.')}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#FF6B2C] text-[#0D0D0D] text-sm font-semibold disabled:opacity-60 cursor-pointer"
        >
          {isFetching ? <LensoraLoader size="xs" tone="current" /> : <RefreshCw className="h-4 w-4" />}
          <span>Try again</span>
        </button>
      </div>
    );
  }

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const amountNumber = Number(amount);
    const amountMinor = Math.round(amountNumber * 100);
    if (!amount.trim() || !Number.isFinite(amountNumber) || amountNumber <= 0) {
      next.amount = 'Enter a withdrawal amount greater than $0.';
    } else if (amountMinor > availableAmount) {
      next.amount = `Amount exceeds available balance (${money(availableAmount)}).`;
    }
    const trimmedBank = bankDetails.trim();
    if (trimmedBank.length < 8) {
      next.bankDetails = 'Enter complete bank or mobile banking details (at least 8 characters).';
    } else if (trimmedBank.length > 2000) {
      next.bankDetails = 'Bank details must be 2000 characters or fewer.';
    }
    return next;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      await request.mutateAsync({
        amount: Math.round(Number(amount) * 100),
        bankDetails: bankDetails.trim(),
      });
      toast.success('Withdrawal request submitted. Waiting for admin approval.');
      setAmount('');
      setBankDetails('');
      setFieldErrors({});
    } catch (submitError) {
      const message = getApiErrorMessage(submitError, 'Withdrawal request failed. Please try again.');
      setFormError(message);
      toast.error(message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#FF6B2C]">Owner finance</p>
          <h1 className="font-heading text-3xl">Wallet &amp; withdrawals</h1>
          <p className="text-sm text-[#A3A3A3] mt-1">
            Withdrawals reserve funds immediately. If an admin rejects a request, the amount returns
            to your available balance automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-[#292929] bg-[#171717] hover:border-[#FF6B2C]/50 text-xs font-semibold text-[#FAFAFA] disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          {isFetching ? (
            <LensoraLoader size="xs" tone="current" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 text-[#FF6B2C]" />
          )}
          <span>Refresh wallet</span>
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Available balance', data.wallet.availableAmount, 'Ready to withdraw'],
          ['Reserved', data.wallet.reservedAmount, 'Held for pending reviews'],
          ['Total earned', data.wallet.earnedAmount, 'Owner share after commission'],
          ['Withdrawn', data.wallet.withdrawnAmount, 'Paid out to your account'],
        ].map(([label, value, hint]) => (
          <div key={String(label)} className="rounded-2xl border border-[#292929] bg-[#171717] p-5">
            <p className="text-xs text-[#A3A3A3]">{label}</p>
            <p className="mt-2 text-xl font-bold tabular-nums">{money(Number(value))}</p>
            <p className="mt-1 text-[11px] text-[#737373]">{hint}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-[0.9fr_1.1fr] gap-5">
        <form
          onSubmit={submit}
          noValidate
          className="rounded-2xl border border-[#292929] bg-[#171717] p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <Landmark className="h-4 w-4 text-[#FF6B2C]" />
              Request manual withdrawal
            </h2>
            <span className="text-[11px] text-[#737373]">
              Available: <strong className="text-[#FAFAFA]">{money(availableAmount)}</strong>
            </span>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-200 flex items-start gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="withdraw-amount" className="block text-xs font-medium text-[#D4D4D4]">
              Amount (USD) <span className="text-[#FF6B2C]">*</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#737373]">
                $
              </span>
              <input
                id="withdraw-amount"
                required
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, amount: undefined }));
                  setFormError(null);
                }}
                placeholder="0.00"
                type="number"
                aria-invalid={Boolean(fieldErrors.amount)}
                className={`w-full rounded-xl border bg-[#0D0D0D] pl-7 pr-3 py-3 text-sm focus:outline-none focus:border-[#FF6B2C] ${
                  fieldErrors.amount ? 'border-rose-500' : 'border-[#292929]'
                }`}
              />
            </div>
            {fieldErrors.amount ? (
              <p className="text-xs text-rose-300">{fieldErrors.amount}</p>
            ) : (
              <p className="text-[11px] text-[#737373]">
                Enter amount in USD. It will be reserved from your available balance.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="withdraw-bank" className="block text-xs font-medium text-[#D4D4D4]">
              Bank / mobile banking details <span className="text-[#FF6B2C]">*</span>
            </label>
            <textarea
              id="withdraw-bank"
              required
              value={bankDetails}
              onChange={(e) => {
                setBankDetails(e.target.value);
                setFieldErrors((prev) => ({ ...prev, bankDetails: undefined }));
                setFormError(null);
              }}
              placeholder="Account holder name, bank/bKash/Nagad, account number or branch details"
              aria-invalid={Boolean(fieldErrors.bankDetails)}
              className={`w-full min-h-24 rounded-xl border bg-[#0D0D0D] p-3 text-sm focus:outline-none focus:border-[#FF6B2C] ${
                fieldErrors.bankDetails ? 'border-rose-500' : 'border-[#292929]'
              }`}
            />
            {fieldErrors.bankDetails ? (
              <p className="text-xs text-rose-300">{fieldErrors.bankDetails}</p>
            ) : (
              <p className="text-[11px] text-[#737373]">
                Encrypted at rest and visible only to Lensora admins for payout.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={request.isPending || availableAmount <= 0}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF6B2C] py-3 text-sm font-semibold text-[#0D0D0D] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {request.isPending ? (
              <>
                <LensoraLoader size="sm" tone="current" />
                <span>Submitting request...</span>
              </>
            ) : (
              <>
                <ArrowDownToLine className="h-4 w-4" />
                <span>Request withdrawal</span>
              </>
            )}
          </button>
          {availableAmount <= 0 && (
            <p className="text-[11px] text-amber-300">
              No withdrawable balance yet. Earnings appear here after a paid booking.
            </p>
          )}
        </form>

        <div className="rounded-2xl border border-[#292929] bg-[#171717] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <Clock3 className="h-4 w-4 text-[#FF6B2C]" />
              Withdrawal requests
            </h2>
            {pendingWithdrawals.length > 0 && (
              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium text-amber-200">
                {pendingWithdrawals.length} pending · {money(data.stats.pendingAmount)}
              </span>
            )}
          </div>

          {data.withdrawals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#292929] bg-[#0D0D0D] p-8 text-center">
              <p className="text-sm text-[#A3A3A3]">No withdrawal requests yet.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.withdrawals.map((withdrawal) => (
                <div
                  key={withdrawal.id}
                  className="rounded-xl border border-[#292929] bg-[#0D0D0D] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold tabular-nums text-[#FAFAFA]">
                      {money(withdrawal.amount)}
                    </p>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[withdrawal.status]}`}
                    >
                      {withdrawal.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#737373]">
                    <span>Requested {formatDhakaDate(withdrawal.createdAt)}</span>
                    {withdrawal.reviewedAt && (
                      <span>Reviewed {formatDhakaDate(withdrawal.reviewedAt)}</span>
                    )}
                  </div>
                  {withdrawal.status === 'REJECTED' && (
                    <p className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-200">
                      Reason: {withdrawal.rejectionReason || 'Rejected by administrator'} — amount
                      returned to available balance.
                    </p>
                  )}
                  {withdrawal.status === 'PAID' && withdrawal.paidAt && (
                    <p className="text-[11px] text-emerald-300">
                      Paid on {formatDhakaDate(withdrawal.paidAt)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[#292929] bg-[#171717] p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <WalletCards className="h-4 w-4 text-[#FF6B2C]" />
          Transaction history
        </h2>
        <div className="mt-4 space-y-2">
          {data.transactions.length ? (
            data.transactions.map((t) => {
              const isCredit = t.type === 'BOOKING_EARNING' || t.type === 'WITHDRAWAL_RELEASED';
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#0D0D0D] p-3.5 text-xs"
                >
                  <span className="min-w-0">
                    <span className="font-medium text-[#FAFAFA]">
                      {TRANSACTION_LABELS[t.type] ?? t.type.replaceAll('_', ' ')}
                    </span>
                    <br />
                    <span className="font-mono text-[11px] text-[#737373]">{t.reference}</span>
                  </span>
                  <span className="text-right shrink-0">
                    <strong
                      className={`block tabular-nums ${isCredit ? 'text-emerald-300' : 'text-[#FAFAFA]'}`}
                    >
                      {isCredit ? '+' : '−'}
                      {money(t.amount)}
                    </strong>
                    <span className="text-[10px] text-[#737373]">
                      {formatDhakaDate(t.createdAt)}
                    </span>
                  </span>
                </div>
              );
            })
          ) : (
            <p className="rounded-xl border border-dashed border-[#292929] bg-[#0D0D0D] p-6 text-center text-sm text-[#A3A3A3]">
              No transactions yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
