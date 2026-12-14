import { createClient } from '@supabase/supabase-js'

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return new Response(JSON.stringify({ error: 'Authentication required' }), { status: 401, headers: corsHeaders })

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } })
    const admin = createClient(supabaseUrl, serviceRole)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return new Response(JSON.stringify({ error: 'Invalid session' }), { status: 401, headers: corsHeaders })

    const { data: profile } = await supabase.from('profiles').select('role,email').eq('id', user.id).maybeSingle()
    if (profile?.role !== 'admin' && (profile?.email || user.email || '').toLowerCase() !== 'torrisemanuel@gmail.com') {
      return new Response(JSON.stringify({ error: 'Administrator access required' }), { status: 403, headers: corsHeaders })
    }

    const body = await req.json()

    if (body.operation === 'test-mpesa-auth') {
      const key = Deno.env.get('MPESA_CONSUMER_KEY')
      const secret = Deno.env.get('MPESA_CONSUMER_SECRET')
      if (!key || !secret) return new Response(JSON.stringify({ success: false, error: 'Daraja secrets are not configured' }), { status: 400, headers: corsHeaders })
      const environment = Deno.env.get('MPESA_ENVIRONMENT') || 'sandbox'
      const baseUrl = environment === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke'
      const response = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${btoa(`${key}:${secret}`)}` } })
      const responseBody = await response.json()
      return new Response(JSON.stringify(response.ok ? { success: true, message: 'Daraja OAuth authentication succeeded', environment } : { success: false, error: 'Daraja OAuth authentication failed', details: responseBody }), { status: response.ok ? 200 : 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    if (body.operation === 'resend-sms') {
      const smsKey = Deno.env.get('BLESSED_TEXTS_API_KEY')
      const senderId = Deno.env.get('BLESSED_TEXTS_SENDER_ID')
      const smsEndpoint = Deno.env.get('BLESSED_TEXTS_ENDPOINT') || 'https://sms.blessedtexts.com/api/sms/v1/sendsms'
      if (!smsKey || !senderId) return new Response(JSON.stringify({ success: false, error: 'BlessedTexts secrets are not configured' }), { status: 400, headers: corsHeaders })

      let record: any = null
      if (body.logId) {
        const { data } = await admin.from('mpesa_logs').select('*').eq('id', body.logId).maybeSingle()
        record = data
      } else if (body.bookingId) {
        const { data } = await admin.from('bookings').select('*').eq('id', body.bookingId).maybeSingle()
        record = data ? { phone_number: data.phone_number, amount_kes: data.total_kes, mpesa_receipt: data.mpesa_receipt } : null
      }
      if (!record?.phone_number) return new Response(JSON.stringify({ success: false, error: 'No phone number available' }), { status: 404, headers: corsHeaders })

      const phone = record.phone_number.replace(/^0/, '254')
      const response = await fetch(smsEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: smsKey, senderId, sender_id: senderId, to: phone, recipient: phone, message: `Official receipt: KES ${record.amount_kes}. Trans Code: ${record.mpesa_receipt || 'N/A'}. Thank you for choosing HotelBook` }),
      })
      if (!response.ok) throw new Error('BlessedTexts request failed')
      if (body.logId) await admin.from('mpesa_logs').update({ sms_status: 'sent', updated_at: new Date().toISOString() }).eq('id', body.logId)
      return new Response(JSON.stringify({ success: true, message: 'SMS confirmation resent' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    return new Response(JSON.stringify({ success: false, error: 'Unknown operation' }), { status: 400, headers: corsHeaders })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected admin operation error'
    return new Response(JSON.stringify({ success: false, error: message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})
