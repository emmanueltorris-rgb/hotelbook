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

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return new Response(JSON.stringify({ error: 'Invalid session' }), { status: 401, headers: corsHeaders })

    const body = await req.json()
    const bookingId = body.bookingId
    const { data: booking, error: bookingError } = await supabase.from('bookings').select('*').eq('id', bookingId).eq('user_id', user.id).maybeSingle()
    if (bookingError || !booking) return new Response(JSON.stringify({ error: 'Booking not found or not owned by caller' }), { status: 403, headers: corsHeaders })

    const consumerKey = Deno.env.get('MPESA_CONSUMER_KEY')
    const consumerSecret = Deno.env.get('MPESA_CONSUMER_SECRET')
    const passkey = Deno.env.get('MPESA_PASSKEY')
    const shortcode = Deno.env.get('MPESA_SHORTCODE')
    const callbackUrl = Deno.env.get('MPESA_CALLBACK_URL')
    const environment = Deno.env.get('MPESA_ENVIRONMENT') || 'sandbox'
    if (!consumerKey || !consumerSecret || !passkey || !shortcode || !callbackUrl) {
      return new Response(JSON.stringify({ error: 'M-Pesa Edge Function secrets are not configured' }), { status: 500, headers: corsHeaders })
    }

    const baseUrl = environment === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke'
    const oauth = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${btoa(`${consumerKey}:${consumerSecret}`)}` } })
    if (!oauth.ok) throw new Error('Daraja OAuth failed')
    const { access_token } = await oauth.json()

    const now = new Date()
    const timestamp = now.getUTCFullYear().toString() + String(now.getUTCMonth() + 1).padStart(2, '0') + String(now.getUTCDate()).padStart(2, '0') + String(now.getUTCHours()).padStart(2, '0') + String(now.getUTCMinutes()).padStart(2, '0') + String(now.getUTCSeconds()).padStart(2, '0')
    const password = btoa(`${shortcode}${passkey}${timestamp}`)
    const phone = String(body.phoneNumber).replace(/\D/g, '').replace(/^0/, '254')

    const stk = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.round(body.amount || booking.total_kes),
        PartyA: phone,
        PartyB: shortcode,
        PhoneNumber: phone,
        CallBackURL: callbackUrl,
        AccountReference: `HOTEL-${booking.id}`,
        TransactionDesc: 'Hotel room booking',
      }),
    })

    const data = await stk.json()
    if (!stk.ok) throw new Error(data.errorMessage || 'STK Push failed')

    await admin.from('mpesa_logs').insert({
      user_id: user.id,
      booking_id: booking.id,
      checkout_request_id: data.CheckoutRequestID,
      merchant_request_id: data.MerchantRequestID,
      phone_number: phone,
      amount_kes: body.amount || booking.total_kes,
      status: 'pending',
      result_code: Number(data.ResponseCode || 0),
      result_desc: data.ResponseDescription,
    })

    return new Response(JSON.stringify({ success: true, data: {
      merchantRequestId: data.MerchantRequestID,
      checkoutRequestId: data.CheckoutRequestID,
      responseCode: data.ResponseCode,
      responseDescription: data.ResponseDescription,
    } }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected M-Pesa error'
    return new Response(JSON.stringify({ success: false, error: message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})
