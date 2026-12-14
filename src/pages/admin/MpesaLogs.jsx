import { useEffect, useMemo, useState } from 'react';
import { fetchMpesaLogs, resendMpesaLogSms } from '../../utils/api';
import { Loader2, Send, Search } from 'lucide-react';

export default function MpesaLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetchMpesaLogs();
      setLogs(response.data || []);
    } catch (error) {
      setNotice({ type: 'error', text: error.response?.data?.error || 'Unable to load M-Pesa logs.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => logs.filter((log) => {
    const logStatus = String(log.status || 'pending').toLowerCase();
    const normalizedStatus = logStatus === 'success' ? 'success' : logStatus === 'failed' ? 'failed' : 'pending';
    const matchesStatus = status === 'All' || normalizedStatus === status.toLowerCase();
    const checkout = log.CheckoutRequestID || log.checkoutRequestId || '';
    const phone = log.phoneNumber || log.PhoneNumber || '';
    const receipt = log.MpesaReceiptNumber || log.mpesaReceiptNumber || '';
    return matchesStatus && `${checkout} ${phone} ${receipt}`.toLowerCase().includes(search.toLowerCase());
  }), [logs, status, search]);

  const resendSms = async (log) => {
    try {
      const id = log.id || log.CheckoutRequestID || log.checkoutRequestId;
      await resendMpesaLogSms(id);
      setNotice({ type: 'success', text: 'M-Pesa receipt SMS resent.' });
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: error.response?.data?.error || 'SMS resend failed.' });
    }
  };

  if (loading) return <div className="flex justify-center py-24"><Loader2 className="h-7 w-7 animate-spin text-primary-600" /></div>;

  return (
    <div className="space-y-6">
      <div><p className="text-sm font-semibold text-primary-600">Transactions</p><h1 className="mt-1 text-3xl font-bold text-slate-950">M-Pesa & SMS logs</h1></div>
      {notice && <div className={`rounded-xl border px-4 py-3 text-sm ${notice.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{notice.text}</div>}

      <div className="flex flex-col justify-between gap-3 sm:flex-row">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input className="input-field pl-10" placeholder="Search checkout ID, phone or receipt" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          {['All', 'Success', 'Pending', 'Failed'].map((option) => <button key={option} onClick={() => setStatus(option)} className={`rounded-lg px-3 py-2 text-sm font-semibold ${status === option ? 'bg-primary-600 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>{option}</button>)}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-5 py-4">Checkout ID</th><th>Phone</th><th>Amount</th><th>Receipt</th><th>Status / Result</th><th>Timestamp</th><th className="px-5">SMS</th></tr>
            </thead>
            <tbody>
              {filtered.map((log, index) => {
                const logStatus = String(log.status || 'pending').toLowerCase();
                const checkout = log.CheckoutRequestID || log.checkoutRequestId || '—';
                const receipt = log.MpesaReceiptNumber || log.mpesaReceiptNumber || '—';
                const timestamp = log.timestamp || log.completedAt || log.createdAt || log.ResultTimestamp;
                return (
                  <tr key={log.id || checkout || index} className="border-t border-slate-100">
                    <td className="px-5 py-4 font-mono text-xs text-slate-700">{checkout}</td>
                    <td className="text-slate-700">{log.phoneNumber || log.PhoneNumber || '—'}</td>
                    <td className="font-bold text-slate-900">KES {Number(log.amount || log.Amount || 0).toLocaleString()}</td>
                    <td className="font-mono text-xs">{receipt}</td>
                    <td><div><span className={`badge ${logStatus === 'success' ? 'badge-success' : logStatus === 'failed' ? 'badge-danger' : 'badge-warning'}`}>{logStatus}</span><p className="mt-1 max-w-[220px] text-xs text-slate-500">Code {log.ResultCode ?? log.resultCode ?? '—'}: {log.ResultDesc || log.resultDesc || '—'}</p></div></td>
                    <td className="text-xs text-slate-600">{timestamp ? new Date(timestamp).toLocaleString() : '—'}</td>
                    <td className="px-5"><div className="flex items-center gap-2"><span className="text-xs text-slate-500">{log.smsStatus || '—'}</span><button title="Resend SMS" onClick={() => resendSms(log)} className="rounded-lg border border-primary-200 p-2 text-primary-700 hover:bg-primary-50"><Send className="h-4 w-4" /></button></div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!filtered.length && <p className="py-12 text-center text-slate-500">No matching M-Pesa records found.</p>}
      </div>
    </div>
  );
}
