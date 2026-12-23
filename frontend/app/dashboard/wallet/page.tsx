'use client';
import { useState } from 'react';
import { Landmark, WalletCards } from 'lucide-react';

import { LensoraLoader } from '@/components/ui/lensora-loader';
import { toast } from 'sonner';
import { useRequestWithdrawal, useWallet } from '@/hooks/use-wallet';
const money = (v: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100);
export default function WalletPage() {
  const { data, isLoading } = useWallet();
  const request = useRequestWithdrawal();
  const [amount, setAmount] = useState('');
  const [bankDetails, setBankDetails] = useState('');
  if (isLoading)
    return (
      <div className="py-24 flex justify-center">
        <LensoraLoader layout="stacked" size="lg" tone="brand" label="Loading wallet..." />
      </div>
    );
  if (!data) return null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await request.mutateAsync({ amount: Math.round(Number(amount) * 100), bankDetails });
      toast.success('Withdrawal request submitted.');
      setAmount('');
      setBankDetails('');
    } catch {}
  };
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-[#FF6B2C]">Owner finance</p>
        <h1 className="font-heading text-3xl">Wallet & withdrawals</h1>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Available', data.wallet.availableAmount],
          ['Reserved', data.wallet.reservedAmount],
          ['Total earned', data.wallet.earnedAmount],
          ['Withdrawn', data.wallet.withdrawnAmount],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl border border-[#292929] bg-[#171717] p-5">
            <p className="text-xs text-[#A3A3A3]">{label}</p>
            <p className="mt-2 text-xl font-bold">{money(Number(value))}</p>
          </div>
        ))}
      </div>
      <div className="grid lg:grid-cols-[.8fr_1.2fr] gap-5">
        <form
          onSubmit={submit}
          className="rounded-2xl border border-[#292929] bg-[#171717] p-5 space-y-4"
        >
          <h2 className="flex gap-2 font-semibold">
            <Landmark className="text-[#FF6B2C]" />
            Request manual withdrawal
          </h2>
          <input
            required
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount in USD"
            type="number"
            className="w-full rounded-xl border border-[#292929] bg-[#0D0D0D] p-3"
          />
          <textarea
            required
            value={bankDetails}
            onChange={(e) => setBankDetails(e.target.value)}
            placeholder="Bank account details"
            className="w-full rounded-xl border border-[#292929] bg-[#0D0D0D] p-3"
          />
          <button
            disabled={request.isPending}
            className="w-full rounded-xl bg-[#FF6B2C] py-3 text-sm font-semibold text-[#0D0D0D]"
          >
            Request withdrawal
          </button>
        </form>
        <div className="rounded-2xl border border-[#292929] bg-[#171717] p-5">
          <h2 className="flex gap-2 font-semibold">
            <WalletCards className="text-[#FF6B2C]" />
            Transaction history
          </h2>
          <div className="mt-4 space-y-2">
            {data.transactions.length ? (
              data.transactions.map((t) => (
                <div
                  key={t.id}
                  className="flex justify-between rounded-xl bg-[#0D0D0D] p-3 text-xs"
                >
                  <span>
                    {t.type}
                    <br />
                    <span className="text-[#A3A3A3]">{t.reference}</span>
                  </span>
                  <strong>{money(t.amount)}</strong>
                </div>
              ))
            ) : (
              <p className="text-sm text-[#A3A3A3]">No transactions yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
