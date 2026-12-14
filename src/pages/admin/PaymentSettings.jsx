import { useState } from 'react';
import { testMpesaAuth } from '../../utils/api';
import { Wifi, ShieldCheck } from 'lucide-react';

export default function PaymentSettings() {
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState(null);

  const testConnection = async () => {
    setTesting(true);
    setNotice(null);
    try {
      const response = await testMpesaAuth();
      setNotice({ type: 'success', text: response.message || 'Daraja OAuth authentication succeeded.' });
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'M-Pesa connection test failed.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div><p className="text-sm font-semibold text-primary-600">Secure configuration</p><h1 className="mt-1 text-3xl font-bold text-slate-950">Payment settings</h1></div>
      {notice && <div className={`rounded-xl border px-4 py-3 text-sm ${notice.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{notice.text}</div>}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4"><ShieldCheck className="mt-1 h-6 w-6 text-primary-600" /><div><h2 className="text-lg font-bold">Supabase Edge Function secrets</h2><p className="mt-2 max-w-3xl text-sm text-slate-600">Daraja and BlessedTexts credentials are never stored in the frontend or database. Add these secrets to Supabase, then redeploy the functions:</p></div></div>
        <pre className="mt-5 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs text-slate-100">{`MPESA_CONSUMER_KEY
MPESA_CONSUMER_SECRET
MPESA_PASSKEY
MPESA_SHORTCODE
MPESA_CALLBACK_URL
MPESA_ENVIRONMENT
BLESSED_TEXTS_API_KEY
BLESSED_TEXTS_SENDER_ID
BLESSED_TEXTS_ENDPOINT`}</pre>
        <button type="button" onClick={testConnection} disabled={testing} className="btn-secondary mt-5 flex items-center gap-2"><Wifi className="h-4 w-4" />{testing ? 'Testing...' : 'Test M-Pesa Connection'}</button>
      </section>
    </div>
  );
}
