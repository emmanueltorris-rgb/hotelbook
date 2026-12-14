import { useEffect, useMemo, useState } from 'react';
import { fetchAdminBookings, updateAdminBookingStatus, resendAdminBookingSms } from '../../utils/api';
import { Loader2, Search, CheckCircle2, Ban, Send } from 'lucide-react';

export default function ManageBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [notice, setNotice] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetchAdminBookings();
      setBookings(response.data || []);
    } catch (error) {
      setNotice({ type: 'error', text: error.response?.data?.error || 'Unable to load bookings.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => bookings.filter((booking) => {
    const status = (booking.status || 'pending').toLowerCase();
    const matchesStatus = filter === 'All' || status === filter.toLowerCase();
    const text = [booking.fullName, booking.guestName, booking.email, booking.phone, booking.roomName, booking.roomId, booking.bookingId]
      .filter(Boolean).join(' ').toLowerCase();
    return matchesStatus && text.includes(search.toLowerCase());
  }), [bookings, filter, search]);

  const setStatus = async (booking, status) => {
    try {
      await updateAdminBookingStatus(booking.id || booking.bookingId, status);
      setNotice({ type: 'success', text: status === 'confirmed' ? 'Payment confirmed.' : 'Booking cancelled.' });
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: error.response?.data?.error || 'Unable to update booking.' });
    }
  };

  const resendSms = async (booking) => {
    try {
      await resendAdminBookingSms(booking.id || booking.bookingId);
      setNotice({ type: 'success', text: 'SMS confirmation resent.' });
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: error.response?.data?.error || 'SMS resend failed.' });
    }
  };

  if (loading) return <div className="flex justify-center py-24"><Loader2 className="h-7 w-7 animate-spin text-primary-600" /></div>;

  return (
    <div className="space-y-6">
      <div><p className="text-sm font-semibold text-primary-600">Reservations</p><h1 className="mt-1 text-3xl font-bold text-slate-950">Manage bookings</h1></div>
      {notice && <div className={`rounded-xl border px-4 py-3 text-sm ${notice.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{notice.text}</div>}

      <div className="flex flex-col justify-between gap-3 sm:flex-row">
        <div className="relative w-full sm:max-w-md"><Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" /><input className="input-field pl-10" placeholder="Search guest, room or booking ID" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <div className="flex flex-wrap gap-2">{['All', 'Pending', 'Confirmed', 'Cancelled'].map((option) => <button key={option} onClick={() => setFilter(option)} className={`rounded-lg px-3 py-2 text-sm font-semibold ${filter === option ? 'bg-primary-600 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>{option}</button>)}</div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-4">Guest</th><th>Room</th><th>Stay</th><th>Total</th><th>Payment</th><th>Receipt</th><th className="px-5">Actions</th></tr></thead>
            <tbody>
              {filtered.map((booking) => {
                const status = (booking.status || 'pending').toLowerCase();
                const receipt = booking.mpesaReceiptNumber || booking.paymentDetails?.mpesaReceiptNumber || '—';
                return (
                  <tr key={booking.id || booking.bookingId} className="border-t border-slate-100">
                    <td className="px-5 py-4"><p className="font-bold text-slate-900">{booking.fullName || booking.guestName || 'Guest'}</p><p className="text-xs text-slate-500">{booking.email || '—'} · {booking.phone || '—'}</p></td>
                    <td className="text-slate-700">{booking.roomName || booking.roomId || '—'}</td>
                    <td><p>{booking.checkIn || '—'}</p><p className="text-xs text-slate-500">to {booking.checkOut || '—'}</p></td>
                    <td className="font-bold text-slate-900">KES {Number(booking.totalAmount || booking.amount || 0).toLocaleString()}</td>
                    <td><span className={`badge ${status === 'confirmed' || status === 'paid' ? 'badge-success' : status === 'cancelled' ? 'badge-danger' : 'badge-warning'}`}>{status}</span></td>
                    <td className="font-mono text-xs text-slate-600">{receipt}</td>
                    <td className="px-5"><div className="flex gap-2">{status !== 'confirmed' && status !== 'paid' && <button title="Confirm Payment" onClick={() => setStatus(booking, 'confirmed')} className="rounded-lg border border-emerald-200 p-2 text-emerald-700 hover:bg-emerald-50"><CheckCircle2 className="h-4 w-4" /></button>} {status !== 'cancelled' && <button title="Cancel Booking" onClick={() => setStatus(booking, 'cancelled')} className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"><Ban className="h-4 w-4" /></button>}<button title="Resend SMS Confirmation" onClick={() => resendSms(booking)} className="rounded-lg border border-primary-200 p-2 text-primary-700 hover:bg-primary-50"><Send className="h-4 w-4" /></button></div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!filtered.length && <p className="py-12 text-center text-slate-500">No matching bookings found.</p>}
      </div>
    </div>
  );
}
