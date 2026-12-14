import { useEffect, useState } from 'react';
import { fetchAdminStats, fetchAdminBookings } from '../../utils/api';
import { Banknote, CalendarCheck, Clock3, BedDouble, Loader2, AlertCircle } from 'lucide-react';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchAdminStats(), fetchAdminBookings()])
      .then(([statsResponse, bookingsResponse]) => {
        setStats(statsResponse.data);
        setBookings(bookingsResponse.data || []);
      })
      .catch(() => setError('Unable to load dashboard data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center py-24"><Loader2 className="h-7 w-7 animate-spin text-primary-600" /></div>;
  if (error) return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700 flex items-center gap-3"><AlertCircle className="h-5 w-5" />{error}</div>;

  const cards = [
    { label: 'Total Revenue', value: `KES ${Number(stats?.totalRevenue || 0).toLocaleString()}`, icon: Banknote, color: 'bg-emerald-50 text-emerald-700' },
    { label: 'Confirmed Bookings', value: stats?.activeBookings || 0, icon: CalendarCheck, color: 'bg-primary-50 text-primary-700' },
    { label: 'Pending Payments', value: stats?.pendingMpesaPayments || 0, icon: Clock3, color: 'bg-amber-50 text-amber-700' },
    { label: 'Available Rooms', value: stats?.availableRooms || 0, icon: BedDouble, color: 'bg-violet-50 text-violet-700' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-semibold text-primary-600">Administration</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-950">Dashboard overview</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <p className="mt-3 text-2xl font-bold text-slate-950">{value}</p>
              </div>
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-3">
          <h2 className="text-lg font-bold text-slate-950">Recent bookings</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                <tr><th className="py-3">Guest</th><th>Room</th><th>Status</th><th>Amount</th></tr>
              </thead>
              <tbody>
                {bookings.slice(0, 8).map((booking, index) => (
                  <tr key={booking.id || booking.bookingId || index} className="border-b border-slate-100 last:border-0">
                    <td className="py-4 font-semibold text-slate-800">{booking.fullName || booking.guestName || 'Guest'}</td>
                    <td className="text-slate-600">{booking.roomName || booking.roomId || '—'}</td>
                    <td><span className="badge badge-primary">{booking.status || 'pending'}</span></td>
                    <td className="font-semibold">KES {Number(booking.totalAmount || booking.amount || 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!bookings.length && <p className="py-10 text-center text-slate-500">No bookings found.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <h2 className="text-lg font-bold text-slate-950">Recent M-Pesa activity</h2>
          <div className="mt-4 space-y-3">
            {(stats?.recentTransactions || []).slice(0, 6).map((transaction, index) => (
              <div key={transaction.id || transaction.checkoutRequestId || index} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                <div>
                  <p className="text-sm font-bold text-slate-800">{transaction.mpesaReceiptNumber || transaction.CheckoutRequestID || 'Pending'}</p>
                  <p className="text-xs text-slate-500">{transaction.phoneNumber || 'Unknown phone'}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold">KES {Number(transaction.amount || 0).toLocaleString()}</p>
                  <p className="text-xs capitalize text-slate-500">{transaction.status || 'pending'}</p>
                </div>
              </div>
            ))}
            {!stats?.recentTransactions?.length && <p className="py-10 text-center text-slate-500">No M-Pesa activity.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
