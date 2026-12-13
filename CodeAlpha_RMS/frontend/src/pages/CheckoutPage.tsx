import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowRight,
  CreditCard,
  MapPin,
  Plus,
  ShieldCheck,
  Tag,
  Wallet,
} from 'lucide-react'
import { PageShell, VegIndicator } from '../components/MotionPrimitives'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { ApiError, authApi, cartApi, ordersApi } from '../services/api'
import type { Address, Order } from '../types'

export function CheckoutPage() {
  const { user } = useAuth()
  const { cart, refreshCart } = useCart()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [addresses, setAddresses] = useState<Address[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<number | 'new'>('new')
  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    street: '',
    city: 'Downtown',
    state: 'CA',
    postal_code: '',
    landmark: '',
    is_default: true,
  })

  const [paymentMethods, setPaymentMethods] = useState<any[]>([])
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [simulateFailure, setSimulateFailure] = useState(false)

  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; title: string } | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [instructions, setInstructions] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null)

  useEffect(() => {
    if (!user) return
    Promise.all([authApi.listAddresses(), ordersApi.paymentMethods()])
      .then(([addrs, pm]) => {
        setAddresses(addrs)
        if (addrs.length > 0) {
          const def = addrs.find((a) => a.is_default) || addrs[0]
          setSelectedAddressId(def.id)
        }
        setPaymentMethods(pm.supported_methods || [])
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Unable to load checkout details', 'error')
      })
  }, [user])

  if (!user || user.role !== 'customer') {
    return (
      <PageShell className="max-w-xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-extrabold text-forest">Customer Sign-In Required</h2>
        <p className="text-sm text-warmgrey mt-2">Sign in with a customer account to complete checkout.</p>
        <Link to="/auth" className="inline-block mt-5 px-6 py-2.5 rounded-full bg-forest text-white text-sm font-bold">
          Go to Sign In
        </Link>
      </PageShell>
    )
  }

  if (confirmedOrder) {
    return (
      <PageShell className="max-w-2xl mx-auto px-4 py-14">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-[2rem] bg-white border border-beige p-8 sm:p-10 text-center shadow-elevated"
        >
          <div className="w-20 h-20 rounded-full bg-sage mx-auto flex items-center justify-center mb-5">
            <svg viewBox="0 0 52 52" className="w-12 h-12">
              <motion.circle
                cx="26"
                cy="26"
                r="23"
                fill="none"
                stroke="#23856D"
                strokeWidth="3"
                strokeDasharray="145"
                initial={{ strokeDashoffset: 145 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 0.45 }}
              />
              <motion.path
                d="M15 27 L23 35 L38 18"
                fill="none"
                stroke="#183D35"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="40"
                initial={{ strokeDashoffset: 40 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 0.4, delay: 0.3 }}
              />
            </svg>
          </div>
          <span className="px-3 py-1 rounded-full bg-sage text-forest text-xs font-extrabold uppercase tracking-wider">
            Order Confirmed
          </span>
          <h1 className="text-3xl font-extrabold text-forest mt-3">Thank You for Your Order!</h1>
          <p className="text-sm text-warmgrey mt-2">
            Order <span className="font-bold text-charcoal">{confirmedOrder.order_number}</span> has been sent to{' '}
            <span className="font-bold text-forest">{confirmedOrder.restaurant_name}</span>.
          </p>

          <div className="mt-6 rounded-2xl bg-cream border border-beige p-4 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-warmgrey">Total Amount</span>
              <span className="font-extrabold text-forest">${confirmedOrder.total_amount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-warmgrey">Payment Status</span>
              <span className="font-bold text-emerald uppercase">{confirmedOrder.payment_status}</span>
            </div>
            {confirmedOrder.payments[0] && (
              <div className="flex justify-between">
                <span className="text-warmgrey">Transaction Reference</span>
                <span className="font-mono font-semibold text-charcoal">
                  {confirmedOrder.payments[0].transaction_ref} ({confirmedOrder.payments[0].provider})
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-3 mt-7">
            <button
              onClick={() => navigate('/orders')}
              className="px-6 py-3 rounded-full bg-forest hover:bg-emerald text-white text-sm font-bold inline-flex items-center gap-2"
            >
              Track Live Order <ArrowRight className="w-4 h-4" />
            </button>
            <Link
              to="/restaurants"
              className="px-6 py-3 rounded-full border border-beige text-charcoal text-sm font-bold hover:bg-cream"
            >
              Browse More Food
            </Link>
          </div>
        </motion.div>
      </PageShell>
    )
  }

  if (cart.items.length === 0) {
    return (
      <PageShell className="max-w-xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-extrabold text-forest">Your Bag is Empty</h2>
        <p className="text-sm text-warmgrey mt-2">Add dishes from any restaurant before checking out.</p>
        <Link to="/restaurants" className="inline-block mt-5 px-6 py-2.5 rounded-full bg-forest text-white text-sm font-bold">
          Explore Restaurants
        </Link>
      </PageShell>
    )
  }

  const discountAmount = appliedCoupon?.discount || 0
  const finalTotal = Math.max(0, cart.subtotal + cart.delivery_fee + cart.tax_amount - discountAmount)

  const handleApplyCoupon = async () => {
    setCouponError(null)
    if (!couponInput.trim()) return
    try {
      const res = await cartApi.validateCoupon(couponInput.trim(), cart.subtotal)
      setAppliedCoupon({ code: res.code, discount: res.discount_amount, title: res.title })
      showToast(res.message, 'success')
    } catch (err) {
      setAppliedCoupon(null)
      setCouponError(err instanceof Error ? err.message : 'Invalid coupon')
    }
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    setCheckoutError(null)

    if (selectedAddressId === 'new') {
      if (!newAddress.street.trim() || !newAddress.city.trim() || !newAddress.postal_code.trim()) {
        setCheckoutError('Please complete street, city, and postal code for the delivery address.')
        return
      }
    }

    setSubmitting(true)
    try {
      const payload: Record<string, any> = {
        payment_method: paymentMethod,
        coupon_code: appliedCoupon?.code || undefined,
        special_instructions: instructions.trim() || undefined,
        simulate_payment_failure: paymentMethod === 'online_test' ? simulateFailure : false,
      }
      if (selectedAddressId === 'new') {
        payload.new_address = newAddress
      } else {
        payload.address_id = selectedAddressId
      }

      const order = await ordersApi.checkout(payload)
      await refreshCart()
      setConfirmedOrder(order)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      showToast(`Order ${order.order_number} placed!`, 'success')
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        const ref = err.data?.detail?.transaction_ref
        setCheckoutError(
          `${err.message}${ref ? ` (Ref: ${ref})` : ''} — Recorded in your order payment history.`,
        )
      } else {
        setCheckoutError(err instanceof Error ? err.message : 'Checkout failed.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageShell className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald">Secure Checkout</p>
        <h1 className="text-3xl font-extrabold text-forest mt-1">Complete Your Order</h1>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Address + Payment */}
        <div className="lg:col-span-7 space-y-6">
          {/* Delivery Address */}
          <div className="rounded-3xl bg-white border border-beige p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg text-forest flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald" /> Delivery Address
              </h2>
              <button
                type="button"
                onClick={() => setSelectedAddressId('new')}
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Add New Address
              </button>
            </div>

            {addresses.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => setSelectedAddressId(addr.id)}
                    className={`text-left p-4 rounded-2xl border transition-all ${
                      selectedAddressId === addr.id
                        ? 'border-emerald bg-sage/30 shadow-xs'
                        : 'border-beige bg-cream/60 hover:border-emerald/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-forest uppercase">{addr.label}</span>
                      {addr.is_default && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-emerald">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-charcoal mt-1">{addr.street}</p>
                    <p className="text-xs text-warmgrey mt-0.5">
                      {addr.city}, {addr.state} {addr.postal_code}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {selectedAddressId === 'new' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-beige/70">
                <input
                  type="text"
                  value={newAddress.label}
                  onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                  placeholder="Label (Home / Work)"
                  className="px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                />
                <input
                  type="text"
                  value={newAddress.street}
                  onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
                  placeholder="Street Address & Apt *"
                  className="px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                />
                <input
                  type="text"
                  value={newAddress.city}
                  onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                  placeholder="City *"
                  className="px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newAddress.state}
                    onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                    placeholder="State *"
                    className="px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                  />
                  <input
                    type="text"
                    value={newAddress.postal_code}
                    onChange={(e) => setNewAddress({ ...newAddress, postal_code: e.target.value })}
                    placeholder="ZIP *"
                    className="px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Delivery Instructions */}
          <div className="rounded-3xl bg-white border border-beige p-6 shadow-card">
            <label className="block font-bold text-sm text-forest mb-2">Kitchen / Delivery Instructions</label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Ring doorbell, leave at concierge, extra napkins..."
              className="w-full px-4 py-2.5 rounded-2xl bg-cream border border-beige text-sm focus:outline-none focus:border-emerald"
            />
          </div>

          {/* Payment System */}
          <div className="rounded-3xl bg-white border border-beige p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg text-forest flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald" /> Payment Method
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald bg-sage/50 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" /> No Raw Card Stored
              </span>
            </div>

            <div className="space-y-3">
              {paymentMethods.map((m) => (
                <label
                  key={m.id}
                  className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-all ${
                    paymentMethod === m.id
                      ? 'border-emerald bg-sage/30'
                      : 'border-beige bg-cream/50 hover:border-emerald/40'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    checked={paymentMethod === m.id}
                    onChange={() => setPaymentMethod(m.id)}
                    className="mt-1 accent-forest"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-forest flex items-center gap-1.5">
                        {m.id === 'cod' ? <Wallet className="w-4 h-4 text-mutedorange" /> : <CreditCard className="w-4 h-4 text-emerald" />}
                        {m.label}
                      </span>
                      {m.is_test_mode && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                          Development Test Mode
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-warmgrey mt-1">{m.description}</p>
                  </div>
                </label>
              ))}
            </div>

            {paymentMethod === 'online_test' && (
              <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-3.5 flex items-center justify-between gap-3">
                <span className="text-xs text-amber-900 font-medium">
                  Test Mode QA Option: Simulate a declined payment failure
                </span>
                <input
                  type="checkbox"
                  checked={simulateFailure}
                  onChange={(e) => setSimulateFailure(e.target.checked)}
                  className="accent-amber-700"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Order Summary */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-beige p-6 shadow-elevated space-y-5 sticky top-24">
          <div>
            <h2 className="font-bold text-lg text-forest">Order Summary</h2>
            <p className="text-xs text-warmgrey">From {cart.restaurant_name}</p>
          </div>

          <div className="divide-y divide-beige/70 max-h-60 overflow-y-auto pr-1">
            {cart.items.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <VegIndicator isVeg={item.is_veg} />
                  <span className="truncate font-medium text-charcoal">
                    {item.quantity}× {item.name}
                  </span>
                </div>
                <span className="font-bold text-forest shrink-0">${item.line_total.toFixed(2)}</span>
              </div>
            ))}
          </div>

          {/* Coupon Code */}
          <div className="pt-2 border-t border-beige">
            <label className="block text-xs font-bold text-charcoal mb-1.5 flex items-center gap-1">
              <Tag className="w-3.5 h-3.5 text-emerald" /> Promo / Coupon Code (Try DINE20 or FREEDEL5)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Enter coupon code"
                className="flex-1 px-3.5 py-2 rounded-xl bg-cream border border-beige text-sm uppercase focus:outline-none focus:border-emerald"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-4 py-2 rounded-xl bg-sage text-forest hover:bg-emerald hover:text-white text-xs font-bold transition-colors"
              >
                Apply
              </button>
            </div>
            {couponError && <p className="text-xs text-red-600 mt-1">{couponError}</p>}
            {appliedCoupon && (
              <p className="text-xs text-emerald font-bold mt-1">
                {appliedCoupon.code} applied (-${appliedCoupon.discount.toFixed(2)})
              </p>
            )}
          </div>

          <div className="space-y-2 text-sm pt-2 border-t border-beige">
            <div className="flex justify-between text-warmgrey">
              <span>Item Subtotal</span>
              <span className="text-charcoal font-medium">${cart.subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-warmgrey">
              <span>Delivery Fee</span>
              <span className="text-charcoal font-medium">${cart.delivery_fee.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-warmgrey">
              <span>Taxes (5%)</span>
              <span className="text-charcoal font-medium">${cart.tax_amount.toFixed(2)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald font-semibold">
                <span>Coupon Discount</span>
                <span>-${discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="pt-3 border-t border-beige flex justify-between text-lg font-extrabold text-forest">
              <span>Final Total</span>
              <span>${finalTotal.toFixed(2)}</span>
            </div>
          </div>

          {checkoutError && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{checkoutError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-full bg-forest hover:bg-emerald disabled:opacity-55 text-white font-bold text-sm transition-colors shadow-soft"
          >
            {submitting ? 'Processing Order...' : `Place Order · $${finalTotal.toFixed(2)}`}
          </button>
        </div>
      </form>
    </PageShell>
  )
}
