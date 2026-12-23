'use client';
import { useQuery } from '@tanstack/react-query';
import { LensoraLoader } from '@/components/ui/lensora-loader';
import { apiClient } from '@/services/api-client';
import type { ApiResponse } from '@/types/auth';
import { useCurrentUser } from '@/hooks/use-auth';
type Payment = {
  id: string;
  paymentReference: string;
  amount: number;
  currency: string;
  status: string;
  paidAt: string | null;
  booking: {
    bookingReference: string;
    creator: { fullName: string };
    room: { name: string; studio: { name: string } };
  };
};
type Data = {
  payments: Payment[];
  summary: { grossPaid: number; commission: number; ownerEarnings: number };
};
const money = (v: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100);
export default function PaymentsPage() {
  const { data: user } = useCurrentUser();
  const q = useQuery({
    queryKey: ['payments', 'history'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Data>>('/payments/history');
      return data.data;
    },
  });
  if (q.isLoading)
    return (
      <div className="py-24 flex justify-center">
        <LensoraLoader layout="stacked" size="lg" tone="brand" label="Loading payments..." />
      </div>
    );
  const d = q.data;
  if (!d) return null;
  const owner = user?.role === 'STUDIO_OWNER',
    admin = user?.role === 'ADMIN';
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-[#FF6B2C]">
          {admin ? 'Platform finance' : owner ? 'Studio revenue' : 'My spend'}
        </p>
        <h1 className="font-heading text-3xl">Payment history</h1>
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        {(admin
          ? [
              ['Gross payments', d.summary.grossPaid],
              ['Platform commission', d.summary.commission],
              ['Platform net', d.summary.grossPaid - d.summary.commission],
            ]
          : owner
            ? [
                ['Gross received', d.summary.grossPaid],
                ['Platform commission', d.summary.commission],
                ['Net earnings', d.summary.ownerEarnings],
              ]
            : [['Total spent', d.summary.grossPaid]]
        ).map(([l, v]) => (
          <div key={String(l)} className="rounded-2xl border border-[#292929] bg-[#171717] p-5">
            <p className="text-xs text-[#A3A3A3]">{l}</p>
            <p className="mt-2 text-xl font-bold">{money(Number(v))}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-[#292929] bg-[#171717] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#292929] text-[#A3A3A3]">
            <tr>
              <th className="p-4">Transaction</th>
              <th>Booking</th>
              <th>Customer</th>
              <th>Studio</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {d.payments.map((p) => (
              <tr key={p.id} className="border-b border-[#292929]/60">
                <td className="p-4 font-mono text-[#FF6B2C]">{p.paymentReference}</td>
                <td>{p.booking.bookingReference}</td>
                <td>{admin || owner ? p.booking.creator.fullName : 'You'}</td>
                <td>{p.booking.room.studio.name}</td>
                <td>{money(p.amount)}</td>
                <td>
                  <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-emerald-300">
                    {p.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!d.payments.length && (
          <div className="p-10 text-center text-[#A3A3A3]">No payment history yet.</div>
        )}
      </div>
    </div>
  );
}
