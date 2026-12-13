import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  ShoppingBag,
  ShieldCheck,
  Store,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { notificationsApi } from '../services/api'
import type { AppNotification } from '../types'
import { BrandLogo } from './BrandLogo'

const LOCATIONS = ['All Areas', 'Downtown', 'Midtown']

export function Navbar() {
  const { user, location: selectedCity, setLocation: setSelectedCity, logout } = useAuth()
  const { cart, setDrawerOpen } = useCart()
  const navigate = useNavigate()
  const routerLoc = useLocation()

  const [searchTerm, setSearchTerm] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notifications, setNotifications] = useState<AppNotification[]>([])

  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  const unreadCount = notifications.filter((n) => !n.is_read).length

  const fetchNotifications = async () => {
    if (!user) {
      setNotifications([])
      return
    }
    try {
      const list = await notificationsApi.list()
      setNotifications(list)
    } catch {
      // silent
    }
  }

  useEffect(() => {
    fetchNotifications()
  }, [user, routerLoc.pathname])

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false)
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchTerm.trim()
    navigate(q ? `/restaurants?search=${encodeURIComponent(q)}` : '/restaurants')
    setMobileOpen(false)
  }

  const handleMarkRead = async (id: number) => {
    await notificationsApi.markRead(id)
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
  }

  const handleMarkAllRead = async () => {
    await notificationsApi.markAllRead()
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
  }

  const portalLink =
    user?.role === 'owner'
      ? { to: '/owner', label: 'Owner Portal', icon: Store }
      : user?.role === 'delivery'
      ? { to: '/delivery', label: 'Delivery Hub', icon: Truck }
      : user?.role === 'admin'
      ? { to: '/admin', label: 'Admin Console', icon: ShieldCheck }
      : null

  return (
    <header className="sticky top-0 z-40 glass-surface border-b border-beige/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-3">
        {/* Left: Logo + Location Selector */}
        <div className="flex items-center gap-4 shrink-0">
          <Link to="/" className="focus:outline-none">
            <BrandLogo size="sm" />
          </Link>

          <div className="hidden md:flex items-center gap-1.5 bg-beige/70 hover:bg-beige rounded-full px-3 py-1.5 text-xs font-semibold text-forest transition-colors">
            <MapPin className="w-3.5 h-3.5 text-emerald" />
            <select
              aria-label="Select delivery area"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer pr-1"
            >
              {LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Center: Search Bar */}
        <form onSubmit={handleSearch} className="hidden lg:flex flex-1 max-w-md relative">
          <Search className="w-4 h-4 text-warmgrey absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search restaurants, sushi, pizza, bowls..."
            className="w-full pl-10 pr-4 py-2 rounded-full bg-cream border border-beige text-sm text-charcoal placeholder:text-warmgrey focus:outline-none focus:border-emerald transition-colors"
          />
        </form>

        {/* Right: Navigation + Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <nav className="hidden md:flex items-center gap-1">
            <Link
              to="/restaurants"
              className={`px-3 py-2 rounded-full text-sm font-semibold transition-colors ${
                routerLoc.pathname.startsWith('/restaurants')
                  ? 'bg-sage/60 text-forest'
                  : 'text-charcoal hover:bg-beige/60'
              }`}
            >
              Explore
            </Link>
            {user?.role === 'customer' && (
              <Link
                to="/orders"
                className={`px-3 py-2 rounded-full text-sm font-semibold transition-colors ${
                  routerLoc.pathname.startsWith('/orders')
                    ? 'bg-sage/60 text-forest'
                    : 'text-charcoal hover:bg-beige/60'
                }`}
              >
                My Orders
              </Link>
            )}
            {portalLink && (
              <Link
                to={portalLink.to}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold transition-colors ${
                  routerLoc.pathname.startsWith(portalLink.to)
                    ? 'bg-forest text-white'
                    : 'bg-sage/60 text-forest hover:bg-sage'
                }`}
              >
                <portalLink.icon className="w-4 h-4" />
                {portalLink.label}
              </Link>
            )}
          </nav>

          {/* Notifications */}
          {user && (
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => {
                  setNotifOpen((o) => !o)
                  fetchNotifications()
                }}
                aria-label="Notifications"
                className="relative p-2.5 rounded-full bg-beige/60 hover:bg-beige text-forest transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-mutedorange text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-beige shadow-elevated overflow-hidden z-50"
                  >
                    <div className="px-4 py-3 border-b border-beige flex items-center justify-between bg-cream/70">
                      <span className="font-bold text-sm text-forest">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          onClick={handleMarkAllRead}
                          className="text-xs font-semibold text-emerald hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-beige/70">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-sm text-warmgrey">No notifications yet.</div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            onClick={() => handleMarkRead(n.id)}
                            className={`w-full text-left px-4 py-3 hover:bg-cream/80 transition-colors flex gap-3 ${
                              !n.is_read ? 'bg-sage/20' : ''
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                                n.is_read ? 'bg-beige' : 'bg-emerald'
                              }`}
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-charcoal">{n.title}</p>
                              <p className="text-xs text-warmgrey mt-0.5 leading-relaxed">{n.message}</p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Cart Button */}
          {(!user || user.role === 'customer') && (
            <button
              onClick={() => setDrawerOpen(true)}
              aria-label="Open cart"
              className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-forest hover:bg-emerald text-white text-sm font-semibold transition-colors shadow-soft"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              {cart.item_count > 0 && (
                <motion.span
                  key={cart.item_count}
                  initial={{ scale: 0.7 }}
                  animate={{ scale: 1 }}
                  className="px-1.5 py-0.5 rounded-full bg-mutedorange text-white text-[11px] font-bold leading-none"
                >
                  {cart.item_count}
                </motion.span>
              )}
            </button>
          )}

          {/* Auth / User Menu */}
          {user ? (
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setProfileOpen((o) => !o)}
                className="inline-flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-white border border-beige hover:border-emerald/50 transition-colors"
              >
                <span className="w-7 h-7 rounded-full bg-forest text-white text-xs font-bold flex items-center justify-center">
                  {user.full_name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden sm:inline text-sm font-semibold text-charcoal max-w-[110px] truncate">
                  {user.full_name.split(' ')[0]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-warmgrey" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-beige shadow-elevated overflow-hidden z-50"
                  >
                    <div className="px-4 py-3 border-b border-beige bg-cream/60">
                      <p className="text-sm font-bold text-charcoal truncate">{user.full_name}</p>
                      <p className="text-xs text-warmgrey truncate">{user.email}</p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-sage text-forest text-[10px] font-bold uppercase tracking-wider">
                        {user.role}
                      </span>
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      {portalLink && (
                        <Link
                          to={portalLink.to}
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-charcoal hover:bg-cream"
                        >
                          <LayoutDashboard className="w-4 h-4 text-emerald" />
                          {portalLink.label}
                        </Link>
                      )}
                      {user.role === 'customer' && (
                        <>
                          <Link
                            to="/orders"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-charcoal hover:bg-cream"
                          >
                            <Package className="w-4 h-4 text-emerald" />
                            Orders & Tracking
                          </Link>
                          <Link
                            to="/profile"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-charcoal hover:bg-cream"
                          >
                            <UserIcon className="w-4 h-4 text-emerald" />
                            Profile & Addresses
                          </Link>
                        </>
                      )}
                      <button
                        onClick={async () => {
                          setProfileOpen(false)
                          await logout()
                          navigate('/')
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-red-700 hover:bg-red-50"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center px-4 py-2 rounded-full border border-forest text-forest hover:bg-forest hover:text-white text-sm font-semibold transition-colors"
            >
              Sign In
            </Link>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden p-2 rounded-xl bg-beige/60 text-forest"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="md:hidden border-t border-beige bg-white overflow-hidden"
          >
            <div className="p-4 space-y-3">
              <form onSubmit={handleSearch} className="relative">
                <Search className="w-4 h-4 text-warmgrey absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search dishes or restaurants..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                />
              </form>
              <div className="flex items-center justify-between bg-cream px-3 py-2 rounded-xl border border-beige">
                <span className="text-xs font-semibold text-warmgrey flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald" /> Area
                </span>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="bg-transparent text-sm font-semibold text-forest"
                >
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <Link
                  to="/restaurants"
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-xl font-semibold text-charcoal hover:bg-cream"
                >
                  Explore Restaurants
                </Link>
                {user?.role === 'customer' && (
                  <>
                    <Link
                      to="/orders"
                      onClick={() => setMobileOpen(false)}
                      className="px-3 py-2.5 rounded-xl font-semibold text-charcoal hover:bg-cream"
                    >
                      My Orders
                    </Link>
                    <Link
                      to="/profile"
                      onClick={() => setMobileOpen(false)}
                      className="px-3 py-2.5 rounded-xl font-semibold text-charcoal hover:bg-cream"
                    >
                      Profile & Addresses
                    </Link>
                  </>
                )}
                {portalLink && (
                  <Link
                    to={portalLink.to}
                    onClick={() => setMobileOpen(false)}
                    className="px-3 py-2.5 rounded-xl font-semibold bg-sage/40 text-forest"
                  >
                    {portalLink.label}
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
