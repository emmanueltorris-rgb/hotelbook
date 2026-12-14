import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../utils/supabaseClient';

const BookingContext = createContext();

export function BookingProvider({ children }) {
  // Load from localStorage on init
  const [bookings, setBookings] = useState([]);

  const [currentBooking, setCurrentBooking] = useState(null);
  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem('hotel_cart');
    return saved ? JSON.parse(saved) : [];
  });

  const [filters, setFilters] = useState({
    category: 'all',
    priceRange: [0, 50000],
    location: 'all',
    searchQuery: ''
  });

  // Persist cart to localStorage
  useEffect(() => {
    localStorage.setItem('hotel_cart', JSON.stringify(cart));
  }, [cart]);

  // Add room to cart
  const addToCart = (room, bookingDetails) => {
    const cartItem = {
      id: `${room.id}-${Date.now()}`,
      roomId: room.id,
      roomName: room.name,
      roomImage: room.image,
      price: room.price,
      category: room.category,
      location: room.location,
      checkIn: bookingDetails.checkIn,
      checkOut: bookingDetails.checkOut,
      guests: bookingDetails.guests,
      nights: bookingDetails.nights,
      totalAmount: room.price * bookingDetails.nights,
      // Guest information
      fullName: bookingDetails.fullName || '',
      email: bookingDetails.email || '',
      phone: bookingDetails.phone || '',
      addedAt: new Date().toISOString()
    };

    setCart(prev => [...prev, cartItem]);
    return cartItem;
  };

  // Remove from cart
  const removeFromCart = (cartItemId) => {
    setCart(prev => prev.filter(item => item.id !== cartItemId));
  };

  // Clear cart
  const clearCart = () => {
    setCart([]);
  };

  // Add completed booking
  const addBooking = (booking) => {
    const newBooking = {
      ...booking,
      bookingId: `BK-${Date.now()}`,
      bookedAt: new Date().toISOString(),
      status: 'confirmed'
    };

    setBookings(prev => [newBooking, ...prev]);
    setCurrentBooking(newBooking);
    clearCart();
    return newBooking;
  };

  // Update booking status (e.g., after payment)
  const updateBookingStatus = (bookingId, status, paymentDetails = null) => {
    setBookings(prev => 
      prev.map(booking => 
        booking.bookingId === bookingId 
          ? { 
              ...booking, 
              status, 
              paymentDetails,
              updatedAt: new Date().toISOString()
            }
          : booking
      )
    );
  };

  // Cancel booking
  const cancelBooking = (bookingId) => {
    updateBookingStatus(bookingId, 'cancelled');
  };

  // Set current booking for checkout
  const setActiveBooking = (booking) => {
    setCurrentBooking(booking);
  };

  // Update filters
  const updateFilters = (newFilters) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  // Calculate cart totals
  const cartTotals = {
    items: cart.length,
    subtotal: cart.reduce((sum, item) => sum + item.totalAmount, 0),
    tax: cart.reduce((sum, item) => sum + item.totalAmount * 0.16, 0), // 16% VAT
    total: cart.reduce((sum, item) => sum + item.totalAmount * 1.16, 0)
  };

  useEffect(() => {
    let active = true;

    const loadBookings = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) {
        setBookings([]);
        return;
      }

      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (!active) return;
      setBookings(error ? [] : (data || []).map(booking => ({
        ...booking,
        bookingId: booking.id,
        roomId: booking.room_id,
        checkIn: booking.check_in,
        checkOut: booking.check_out,
        guests: booking.guests,
        totalAmount: booking.total_kes,
        mpesaReceiptNumber: booking.mpesa_receipt,
        phone: booking.phone_number,
        createdAt: booking.created_at,
      })));
    };

    loadBookings();
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setBookings([]);
      else loadBookings();
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const value = {
    bookings,
    currentBooking,
    cart,
    cartTotals,
    filters,
    addToCart,
    removeFromCart,
    clearCart,
    addBooking,
    updateBookingStatus,
    cancelBooking,
    setActiveBooking,
    updateFilters
  };

  return (
    <BookingContext.Provider value={value}>
      {children}
    </BookingContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useBooking() {
  const context = useContext(BookingContext);
  if (!context) {
    throw new Error('useBooking must be used within a BookingProvider');
  }
  return context;
}