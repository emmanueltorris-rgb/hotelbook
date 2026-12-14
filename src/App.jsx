import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Home from './pages/Home'
import RoomDetails from './pages/RoomDetails'
import Checkout from './pages/Checkout'
import BookingHistory from './pages/BookingHistory'
import SignIn from './pages/SignIn'
import SignUp from './pages/SignUp'
import HowMpesaWorks from './pages/HowMpesaWorks'
import Support from './pages/Support'
import Footer from './components/Footer'
import HotelMap from './components/HotelMap'
import RoomPage from "./pages/RoomsPage"
import AdminRoute from './components/admin/AdminRoute'
import AdminLayout from './components/admin/AdminLayout'
import AdminDashboard from './pages/admin/AdminDashboard'
import ManageRooms from './pages/admin/ManageRooms'
import ManageBookings from './pages/admin/ManageBookings'
import MpesaLogs from './pages/admin/MpesaLogs'
import PaymentSettings from './pages/admin/PaymentSettings'
import ManageUsers from './pages/admin/ManageUsers'

function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Navbar />
      <main className="flex-grow">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/how-mpesa-works" element={<HowMpesaWorks />} />
          <Route path="/support" element={<Support />} />
          <Route path="/room/:id" element={<RoomDetails />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/rooms" element={<RoomPage />} />
          <Route path="/bookings" element={<BookingHistory />} />
        </Routes>
      </main>

      <div className="px-4 py-6 bg-white">
        <h2 className="text-xl font-semibold text-center mb-4">Our Location</h2>
        <HotelMap lat={-1.286389} lng={36.817223} hotelName="HotelBook - Nairobi" />
      </div>
      <Footer />
    </div>
  )
}

function App() {
  return (
    <Routes>
      <Route element={<AdminRoute />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="rooms" element={<ManageRooms />} />
          <Route path="bookings" element={<ManageBookings />} />
          <Route path="mpesa-logs" element={<MpesaLogs />} />
          <Route path="payment-settings" element={<PaymentSettings />} />
          <Route path="users" element={<ManageUsers />} />
        </Route>
      </Route>
      <Route path="/*" element={<PublicLayout />} />
    </Routes>
  )
}

export default App