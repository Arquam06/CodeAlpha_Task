import React from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { CartDrawer } from './components/CartDrawer'
import { Footer } from './components/Footer'
import { Navbar } from './components/Navbar'
import { AdminDashboard } from './pages/AdminDashboard'
import { AuthPage } from './pages/AuthPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { DeliveryDashboard } from './pages/DeliveryDashboard'
import { HomePage } from './pages/HomePage'
import { OrdersPage } from './pages/OrdersPage'
import { OwnerDashboard } from './pages/OwnerDashboard'
import { ProfilePage } from './pages/ProfilePage'
import { RestaurantDetailPage } from './pages/RestaurantDetailPage'
import { RestaurantsPage } from './pages/RestaurantsPage'

export function App() {
  return (
    <div className="min-h-screen flex flex-col bg-cream text-charcoal">
      <Navbar />
      <CartDrawer />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/restaurants" element={<RestaurantsPage />} />
          <Route path="/restaurants/:slug" element={<RestaurantDetailPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/owner" element={<OwnerDashboard />} />
          <Route path="/delivery" element={<DeliveryDashboard />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <Footer />
    </div>
  )
}

export default App
