import { supabase } from './supabaseClient'

const mapRoom = (room) => room ? ({
  ...room,
  id: room.id,
  name: room.name,
  price: room.price_kes,
  image: room.image_url,
  status: room.available ? 'available' : 'unavailable',
  currency: 'KES',
  reviews: room.reviews || 0,
  maxGuests: room.max_guests || 1,
}) : null

export const fetchRooms = async () => {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('available', true)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data || []).map(mapRoom)
}

export const fetchRoomById = async (id) => {
  const { data, error } = await supabase.from('rooms').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return mapRoom(data)
}

export const updateRoomStatus = async (id, status) => {
  const { data, error } = await supabase.from('rooms').update({ available: status === 'available' }).eq('id', id).select().single()
  if (error) throw error
  return mapRoom(data)
};

// Booking APIs
export const fetchBookings = async () => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []
  const { data, error } = await supabase.from('bookings').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export const createBooking = async (booking) => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Authentication required')
  const payload = {
    user_id: user.id,
    room_id: booking.roomId,
    check_in: booking.checkIn,
    check_out: booking.checkOut,
    guests: booking.guests,
    total_kes: booking.totalAmount,
    status: booking.status || 'pending',
    mpesa_receipt: booking.paymentDetails?.mpesaReceiptNumber || null,
    phone_number: booking.phone,
  }
  const { data, error } = await supabase.from('bookings').insert(payload).select().single()
  if (error) throw error
  return data
}

// M-Pesa APIs
export const initiateSTKPush = async (paymentData) => {
  const { data, error } = await supabase.functions.invoke('mpesa-stk-push', { body: paymentData })
  if (error) throw error
  return data
}

export const simulateSTKPush = async (paymentData) => initiateSTKPush({ ...paymentData, simulate: true })

export const checkTransactionStatus = async (checkoutRequestId) => {
  const { data, error } = await supabase.from('mpesa_logs').select('*').eq('checkout_request_id', checkoutRequestId).maybeSingle()
  if (error) throw error
  return { success: true, data: data ? { checkoutRequestId, status: data.status, mpesaReceiptNumber: data.mpesa_receipt, resultCode: data.result_code, resultDesc: data.result_desc, amount: data.amount_kes, phoneNumber: data.phone_number } : null }
}

export const fetchTransactions = async () => {
  const { data, error } = await supabase.from('mpesa_logs').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return { success: true, data: data || [] }
};

const getAdminAuthConfig = () => {
  const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
  const token = localStorage.getItem('token') || localStorage.getItem('jwtToken');
  return {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(storedUser?.uid ? { 'x-user-id': storedUser.uid } : {}),
      ...(storedUser?.email ? { 'x-user-email': storedUser.email } : {}),
    },
  };
};

export const fetchAdminStats = async () => {
  const [{ data: rooms }, { data: bookings }, { data: logs }] = await Promise.all([
    supabase.from('rooms').select('*'),
    supabase.from('bookings').select('*'),
    supabase.from('mpesa_logs').select('*').order('created_at', { ascending: false }).limit(10),
  ])
  const confirmed = (bookings || []).filter(b => b.status === 'confirmed' || b.status === 'paid')
  return { data: {
    totalRevenue: confirmed.reduce((sum, b) => sum + Number(b.total_kes || 0), 0),
    activeBookings: confirmed.length,
    pendingMpesaPayments: (logs || []).filter(l => l.status === 'pending').length,
    availableRooms: (rooms || []).filter(r => r.available).length,
    recentTransactions: logs || [],
  } }
}

export const fetchAdminRooms = async () => {
  const { data, error } = await supabase.from('rooms').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return { data: (data || []).map(mapRoom) }
}

export const createAdminRoom = async (room) => {
  const payload = {
    name: room.name,
    category: room.category,
    location: room.location,
    price_kes: Number(room.price),
    rating: Number(room.rating || 0),
    available: room.status ? room.status === 'available' : true,
    amenities: room.amenities || [],
    image_url: room.image,
    description: room.description,
  }
  const { data, error } = await supabase.from('rooms').insert(payload).select().single()
  if (error) throw error
  return { data: mapRoom(data) }
}

export const updateAdminRoom = async (id, room) => {
  const payload = {}
  if (room.name !== undefined) payload.name = room.name
  if (room.category !== undefined) payload.category = room.category
  if (room.location !== undefined) payload.location = room.location
  if (room.price !== undefined) payload.price_kes = Number(room.price)
  if (room.rating !== undefined) payload.rating = Number(room.rating)
  if (room.status !== undefined) payload.available = room.status === 'available'
  if (room.amenities !== undefined) payload.amenities = room.amenities
  if (room.image !== undefined) payload.image_url = room.image
  if (room.description !== undefined) payload.description = room.description
  const { data, error } = await supabase.from('rooms').update(payload).eq('id', id).select().single()
  if (error) throw error
  return { data: mapRoom(data) }
}

export const deleteAdminRoom = async (id) => {
  const { error } = await supabase.from('rooms').delete().eq('id', id)
  if (error) throw error
  return { success: true }
}

export const fetchAdminUsers = async () => {
  const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return { data: (data || []).map(p => ({ ...p, uid: p.id, displayName: p.full_name })) }
}

export const updateAdminUserRole = async (id, role) => {
  const { data, error } = await supabase.from('profiles').update({ role }).eq('id', id).select().single()
  if (error) throw error
  return { data }
}

export const fetchAdminBookings = async () => {
  const { data, error } = await supabase.from('bookings').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return { data: data || [] }
}

export const updateAdminBookingStatus = async (id, status) => {
  const { data, error } = await supabase.from('bookings').update({ status }).eq('id', id).select().single()
  if (error) throw error
  return { data }
}

export const fetchMpesaLogs = async () => {
  const { data, error } = await supabase.from('mpesa_logs').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return { data: data || [] }
}

export const resendMpesaLogSms = async (id) => {
  const { data, error } = await supabase.functions.invoke('admin-operations', { body: { operation: 'resend-sms', logId: id } })
  if (error) throw error
  return data
}

export const resendAdminBookingSms = async (id) => {
  const { data, error } = await supabase.functions.invoke('admin-operations', { body: { operation: 'resend-sms', bookingId: id } })
  if (error) throw error
  return data
}

export const fetchPaymentConfig = async () => ({ data: { environment: 'Edge Function secrets', shortcode: '', callbackUrl: '', blessedTextsSenderId: '', hasConsumerKey: false, hasConsumerSecret: false, hasPasskey: false, hasSmsKey: false } })
export const updatePaymentConfig = async () => ({ success: false, message: 'Credentials must be configured as Supabase Edge Function secrets.' })
export const testMpesaAuth = async () => {
  const { data, error } = await supabase.functions.invoke('admin-operations', { body: { operation: 'test-mpesa-auth' } })
  if (error) throw error
  return data
}