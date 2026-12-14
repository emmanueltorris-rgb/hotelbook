import { createClient } from '@supabase/supabase-js'

Deno.serve(async (req) => {
  try {
    const callback = await req.json()
    const stk = callback?.Body?.stkCallback
    if (!stk) return new Response(JSON.stringify({ ResultCode: 0, ResultDesc: 'Invalid callback ignored' }), { status: 200, headers: { 'Content-Type': 'application/json' } })

    const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const admin = createClient(supabaseUrl, serviceRole)

    const checkoutId = stk.CheckoutRequestID
    const resultCode = Number(stk.ResultCode)
    const receiptItem = stk.CallbackMetadata?.Item?.find((item: any) => item.Name === 'MpesaReceiptNumber')
    const phoneItem = stk.CallbackMetadata?.Item?.find((item: any) => item.Name === 'PhoneNumber')
    const receipt = receiptItem?.Value?.toString() || null

    const { data: log } = await admin.from('mpesa_logs').select('*').eq('checkout_request_id', checkoutId).maybeSingle()

    await admin.from('mpesa_logs').update({
      mpesa_receipt: receipt,
      phone_number: phoneItem?.Value?.toString() || log?.phone_number,
      result_code: resultCode,
      result_desc: stk.ResultDesc,
      status: resultCode === 0 ? 'success' : 'failed',
    }).eq('checkout_request_id', checkoutId)

    if (resultCode === 0 && log?.booking_id) {
      await admin.from('bookings').update({ status: 'confirmed', mpesa_receipt: receipt }).eq('id', log.booking_id)

      const smsKey = Deno.env.get('BLESSED_TEXTS_API_KEY')
      const senderId = Deno.env.get('BLESSED_TEXTS_SENDER_ID')
      const smsEndpoint = Deno.env.get('BLESSED_TEXTS_ENDPOINT') || 'https://sms.blessedtexts.com/api/sms/v1/sendsms'
      if (smsKey && senderId && log.phone_number) {
        await fetch(smsEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey: smsKey,
            senderId,
            sender_id: senderId,
            to: log.phone_number,
            recipient: log.phone_number,
            message: `Confirmed! Payment of KES ${log.amount_kes} received. Receipt ${receipt}. Thank you for choosing HotelBook`,
          }),
        })
      }
    }

    return new Response(JSON.stringify({ ResultCode: 0, ResultDesc: 'Callback received successfully' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  } catch (_error) {
    return new Response(JSON.stringify({ ResultCode: 0, ResultDesc: 'Callback received' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }
})
