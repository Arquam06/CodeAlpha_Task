import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, Store, Truck, User as UserIcon } from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { PageShell } from '../components/MotionPrimitives'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { authApi } from '../services/api'

const DEMO_ACCOUNTS = [
  { label: 'Customer', email: 'customer@dineflow.app', role: 'customer' },
  { label: 'Owner', email: 'owner@dineflow.app', role: 'owner' },
  { label: 'Delivery', email: 'delivery@dineflow.app', role: 'delivery' },
  { label: 'Admin', email: 'admin@dineflow.app', role: 'admin' },
]

export function AuthPage() {
  const [searchParams] = useSearchParams()
  const initialMode = (searchParams.get('mode') as 'login' | 'register' | 'forgot') || 'login'
  const initialRole = (searchParams.get('role') as 'customer' | 'owner' | 'delivery') || 'customer'

  const { login, register } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode)
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)

  // Login fields
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // Register fields
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<'customer' | 'owner' | 'delivery'>(initialRole)
  const [restaurantName, setRestaurantName] = useState('')
  const [cuisineType, setCuisineType] = useState('')
  const [restaurantAddress, setRestaurantAddress] = useState('')
  const [vehicleType, setVehicleType] = useState('Scooter')
  const [vehicleNumber, setVehicleNumber] = useState('')

  // Reset password fields
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [tokenRequested, setTokenRequested] = useState(false)

  const redirectByRole = (userRole: string) => {
    if (userRole === 'owner') navigate('/owner')
    else if (userRole === 'delivery') navigate('/delivery')
    else if (userRole === 'admin') navigate('/admin')
    else navigate('/')
  }

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Please enter both email and password.')
      return
    }
    setLoading(true)
    try {
      const user = await login(email.trim(), password)
      showToast(`Welcome back, ${user.full_name}!`, 'success')
      redirectByRole(user.role)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.')
    } finally {
      setLoading(false)
    }
  }

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (fullName.trim().length < 2) return setError('Full name must be at least 2 characters.')
    if (!email.includes('@')) return setError('Please enter a valid email address.')
    if (password.length < 6) return setError('Password must be at least 6 characters.')
    if (role === 'owner' && !restaurantName.trim()) {
      return setError('Please enter your restaurant name.')
    }

    setLoading(true)
    try {
      const user = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        role,
        restaurant_name: role === 'owner' ? restaurantName.trim() : undefined,
        cuisine_type: role === 'owner' ? cuisineType.trim() || 'Contemporary' : undefined,
        restaurant_address: role === 'owner' ? restaurantAddress.trim() || 'Downtown Market' : undefined,
        vehicle_type: role === 'delivery' ? vehicleType : undefined,
        vehicle_number: role === 'delivery' ? vehicleNumber.trim() || 'DF-NEW-101' : undefined,
      })
      showToast('Account created successfully!', 'success')
      redirectByRole(user.role)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfoMsg(null)
    setLoading(true)
    try {
      if (!tokenRequested) {
        const res = await authApi.forgotPassword(email.trim())
        setTokenRequested(true)
        if (res.dev_reset_token) {
          setResetToken(res.dev_reset_token)
          setInfoMsg(`Development reset token generated and pre-filled: ${res.dev_reset_token}`)
        } else {
          setInfoMsg(res.message)
        }
      } else {
        if (newPassword.length < 6) {
          setError('New password must be at least 6 characters.')
          setLoading(false)
          return
        }
        const res = await authApi.resetPassword(resetToken.trim(), newPassword)
        showToast(res.message, 'success')
        setTokenRequested(false)
        setMode('login')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.')
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = (demoEmail: string) => {
    setMode('login')
    setError(null)
    setEmail(demoEmail)
    setPassword('DineFlow@2026')
  }

  return (
    <PageShell className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12">
      <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-[2rem] bg-white border border-beige shadow-elevated overflow-hidden">
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-forest to-emerald text-white p-8 flex flex-col justify-between gap-8">
          <div>
            <BrandLogo variant="light" size="md" showTagline />
            <h2 className="text-2xl font-extrabold mt-8 leading-snug">
              One Ecosystem for Diners, Kitchens, Couriers & Admins.
            </h2>
            <p className="text-xs text-sage/85 mt-3 leading-relaxed">
              Every login uses real JWT authentication and role-based backend permissions. Test any portal below using the demo credentials.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-mutedorange">
              Quick-Fill Demo Accounts (Pass: DineFlow@2026)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="text-left px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 transition-colors"
                >
                  <p className="text-xs font-bold text-white">{acc.label}</p>
                  <p className="text-[10px] text-sage/80 truncate">{acc.email}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10">
          {/* Mode Tabs */}
          <div className="inline-flex rounded-full bg-cream p-1 border border-beige mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError(null)
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
                mode === 'login' ? 'bg-forest text-white' : 'text-charcoal'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setError(null)
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
                mode === 'register' ? 'bg-forest text-white' : 'text-charcoal'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('forgot')
                setError(null)
                setInfoMsg(null)
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
                mode === 'forgot' ? 'bg-forest text-white' : 'text-charcoal'
              }`}
            >
              Reset Password
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 rounded-2xl bg-sage/50 border border-emerald/30 px-4 py-3 text-xs font-semibold text-forest flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald" />
              <span className="break-all">{infoMsg}</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            {mode === 'login' && (
              <motion.form
                key="login"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                onSubmit={handleLoginSubmit}
                className="space-y-4"
              >
                <div>
                  <h1 className="text-2xl font-extrabold text-forest">Welcome Back</h1>
                  <p className="text-xs text-warmgrey mt-0.5">Sign in to continue your DineFlow experience.</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-warmgrey absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-cream border border-beige text-sm focus:outline-none focus:border-emerald"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-warmgrey absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPwd ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-cream border border-beige text-sm focus:outline-none focus:border-emerald"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((s) => !s)}
                      aria-label="Toggle password visibility"
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-warmgrey hover:text-forest"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-forest hover:bg-emerald disabled:opacity-60 text-white font-bold text-sm transition-colors shadow-soft"
                >
                  {loading ? 'Signing In...' : 'Sign In'}
                </button>
              </motion.form>
            )}

            {mode === 'register' && (
              <motion.form
                key="register"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                onSubmit={handleRegisterSubmit}
                className="space-y-3.5"
              >
                <div>
                  <h1 className="text-2xl font-extrabold text-forest">Join DineFlow</h1>
                  <p className="text-xs text-warmgrey mt-0.5">Choose your account type to get started.</p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'customer', label: 'Customer', icon: UserIcon },
                    { id: 'owner', label: 'Restaurant', icon: Store },
                    { id: 'delivery', label: 'Delivery', icon: Truck },
                  ].map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRole(r.id as any)}
                      className={`p-2.5 rounded-2xl border text-center transition-all ${
                        role === r.id
                          ? 'bg-sage/60 border-emerald text-forest font-bold'
                          : 'bg-cream border-beige text-warmgrey hover:text-charcoal'
                      }`}
                    >
                      <r.icon className="w-4 h-4 mx-auto mb-1" />
                      <span className="text-xs">{r.label}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-charcoal mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm focus:outline-none focus:border-emerald"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-charcoal mb-1">Phone</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 555-0199"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm focus:outline-none focus:border-emerald"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@example.com"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm focus:outline-none focus:border-emerald"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">Password</label>
                  <div className="relative">
                    <input
                      type={showPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-2xl bg-cream border border-beige text-sm focus:outline-none focus:border-emerald"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((s) => !s)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-warmgrey"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {role === 'owner' && (
                  <div className="rounded-2xl bg-cream p-3.5 border border-beige space-y-2.5">
                    <p className="text-[11px] font-bold text-emerald uppercase tracking-wider">
                      Restaurant Application Details
                    </p>
                    <input
                      type="text"
                      required
                      value={restaurantName}
                      onChange={(e) => setRestaurantName(e.target.value)}
                      placeholder="Restaurant Name (e.g. Cedar Table)"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-beige text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={cuisineType}
                        onChange={(e) => setCuisineType(e.target.value)}
                        placeholder="Cuisine (e.g. Italian)"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-beige text-sm"
                      />
                      <input
                        type="text"
                        value={restaurantAddress}
                        onChange={(e) => setRestaurantAddress(e.target.value)}
                        placeholder="Street Address"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-beige text-sm"
                      />
                    </div>
                  </div>
                )}

                {role === 'delivery' && (
                  <div className="rounded-2xl bg-cream p-3.5 border border-beige grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value)}
                      placeholder="Vehicle (e.g. E-Bike)"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-beige text-sm"
                    />
                    <input
                      type="text"
                      value={vehicleNumber}
                      onChange={(e) => setVehicleNumber(e.target.value)}
                      placeholder="Plate / ID Number"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-beige text-sm"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-forest hover:bg-emerald disabled:opacity-60 text-white font-bold text-sm transition-colors"
                >
                  {loading ? 'Creating Account...' : 'Create Account'}
                </button>
              </motion.form>
            )}

            {mode === 'forgot' && (
              <motion.form
                key="forgot"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                onSubmit={handleForgotSubmit}
                className="space-y-4"
              >
                <div>
                  <h1 className="text-2xl font-extrabold text-forest">Reset Password</h1>
                  <p className="text-xs text-warmgrey mt-0.5">
                    Request a secure reset token and choose a new password.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1.5">Account Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm"
                  />
                </div>

                {tokenRequested && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-charcoal mb-1.5">Reset Token</label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-warmgrey absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={resetToken}
                          onChange={(e) => setResetToken(e.target.value)}
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-charcoal mb-1.5">New Password</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm"
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-forest hover:bg-emerald text-white font-bold text-sm"
                >
                  {loading
                    ? 'Processing...'
                    : tokenRequested
                    ? 'Confirm New Password'
                    : 'Generate Reset Token'}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </PageShell>
  )
}
