import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Package,
  RefreshCw,
  RotateCcw,
  Star,
  Truck,
  XCircle,
} from 'lucide-react'
import { PageShell, VegIndicator } from '../components/MotionPrimitives'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { ordersApi, reviewsApi } from '../services/api'
import type { Order } from '../types'

const LIFECYCLE_STEPS = [
  { key: 'placed', label: 'Placed', icon: Package },
  { key: 'accepted', label: 'Accepted', icon: CheckCircle2 },
  { key: 'preparing', label: 'Preparing', icon: ChefHat },
  { key: 'ready_for_pickup', label: 'Ready', icon: Clock },
  { key: 'out_for_delivery', label: 'On the Way', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
]

export function OrdersPage() {
  const { user } = useAuth()
  const { refreshCart, setDrawerOpen } = useCart()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [reviewModalOrder, setReviewModalOrder] = useState<Order | null>(null)
  const [foodRating, setFoodRating] = useState(5)
  const [restaurantRating, setRestaurantRating] = useState(5)
  const [comment, setComment] = useState('')

  const loadOrders = async () => {
    if (!user) return
    try {
      const data = await ordersApi.listMyOrders()
      setOrders(data)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load orders', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadOrders()
  }, [user])

  const handleCancel = async (orderId: number) => {
    try {
      await ordersApi.cancelOrder(orderId, 'Cancelled by customer from order tracking')
      showToast('Order cancelled.', 'info')
      loadOrders()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel order', 'error')
    }
  }

  const handleReorder = async (orderId: number) => {
    try {
      const res = await ordersApi.reorder(orderId)
      await refreshCart()
      showToast(res.message, 'success')
      setDrawerOpen(true)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to reorder', 'error')
    }
  }

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewModalOrder) return
    try {
      await reviewsApi.submit({
        order_id: reviewModalOrder.id,
        food_rating: foodRating,
        restaurant_rating: restaurantRating,
        comment,
      })
      showToast('Thank you! Your verified review has been published.', 'success')
      setReviewModalOrder(null)
      setComment('')
      loadOrders()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit review', 'error')
    }
  }

  if (!user) {
    return (
      <PageShell className="max-w-xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-extrabold text-forest">Sign in to View Orders</h2>
        <Link to="/auth" className="inline-block mt-4 px-6 py-2.5 rounded-full bg-forest text-white text-sm font-bold">
          Sign In
        </Link>
      </PageShell>
    )
  }

  return (
    <PageShell className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald">Live Tracking & History</p>
          <h1 className="text-3xl font-extrabold text-forest mt-1">My Orders</h1>
        </div>
        <button
          onClick={loadOrders}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-beige text-xs font-bold text-forest hover:border-emerald"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 rounded-3xl bg-white border border-beige animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl bg-white border border-beige p-12 text-center">
          <h3 className="text-lg font-bold text-forest">No orders placed yet</h3>
          <p className="text-sm text-warmgrey mt-1">Explore restaurants to place your first DineFlow order.</p>
          <button
            onClick={() => navigate('/restaurants')}
            className="mt-5 px-5 py-2.5 rounded-full bg-forest text-white text-sm font-bold"
          >
            Browse Kitchens
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const currentIdx = LIFECYCLE_STEPS.findIndex((s) => s.key === order.status)
            return (
              <div key={order.id} className="rounded-3xl bg-white border border-beige p-6 shadow-card space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-beige pb-4">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono font-extrabold text-sm text-forest">{order.order_number}</span>
                      <span
                        className={`px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase ${
                          order.status === 'delivered'
                            ? 'bg-sage text-forest'
                            : order.status === 'cancelled'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {order.status.replace(/_/g, ' ')}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-cream border border-beige text-[11px] font-bold text-charcoal uppercase">
                        Payment: {order.payment_status}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-charcoal mt-1">{order.restaurant_name}</h3>
                    <p className="text-xs text-warmgrey">
                      Placed {new Date(order.placed_at).toLocaleString()} · Deliver to{' '}
                      {order.address_snapshot?.street}, {order.address_snapshot?.city}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-extrabold text-forest">${order.total_amount.toFixed(2)}</p>
                    <p className="text-xs text-warmgrey uppercase">{order.payment_method.replace('_', ' ')}</p>
                  </div>
                </div>

                {/* Live Timeline */}
                {order.status === 'cancelled' ? (
                  <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800 flex items-center gap-2">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>
                      Cancelled ({order.cancelled_by || 'system'}): {order.cancellation_reason || 'Order cancelled'}.
                      {order.payment_status === 'refunded' && ' Payment has been marked refunded.'}
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {LIFECYCLE_STEPS.map((step, idx) => {
                      const done = idx <= currentIdx
                      return (
                        <div
                          key={step.key}
                          className={`rounded-2xl p-2.5 border text-center transition-colors ${
                            done
                              ? 'bg-sage/45 border-emerald/40 text-forest'
                              : 'bg-cream/60 border-beige text-warmgrey'
                          }`}
                        >
                          <step.icon className={`w-4 h-4 mx-auto mb-1 ${done ? 'text-emerald' : 'text-warmgrey'}`} />
                          <p className="text-[11px] font-bold leading-tight">{step.label}</p>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Items & Payments */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="rounded-2xl bg-cream/70 border border-beige p-4 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-warmgrey">Ordered Dishes</p>
                    {order.items.map((it) => (
                      <div key={it.id} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-medium text-charcoal">
                          <VegIndicator isVeg={it.is_veg_snapshot} />
                          {it.quantity}× {it.item_name_snapshot}
                        </span>
                        <span className="font-bold text-forest">${it.line_total.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl bg-cream/70 border border-beige p-4 space-y-2 text-xs">
                    <p className="text-xs font-bold uppercase tracking-wider text-warmgrey flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5" /> Payment & Delivery Info
                    </p>
                    {order.payments.map((p) => (
                      <div key={p.id} className="flex justify-between">
                        <span className="font-mono text-charcoal">{p.transaction_ref}</span>
                        <span className="font-bold uppercase text-emerald">
                          {p.provider} · {p.status}
                        </span>
                      </div>
                    ))}
                    {order.delivery_partner_name && (
                      <p className="text-charcoal font-medium pt-1">
                        Courier: <span className="font-bold text-forest">{order.delivery_partner_name}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                  <button
                    onClick={() => handleReorder(order.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cream border border-beige hover:border-emerald text-xs font-bold text-forest"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reorder
                  </button>

                  {['placed', 'accepted'].includes(order.status) && (
                    <button
                      onClick={() => handleCancel(order.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-red-50 border border-red-200 hover:bg-red-100 text-xs font-bold text-red-700"
                    >
                      Cancel Order
                    </button>
                  )}

                  {order.status === 'delivered' && !order.has_review && (
                    <button
                      onClick={() => setReviewModalOrder(order)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest hover:bg-emerald text-white text-xs font-bold"
                    >
                      <Star className="w-3.5 h-3.5 text-mutedorange" /> Leave Verified Review
                    </button>
                  )}
                  {order.has_review && (
                    <span className="text-xs font-bold text-emerald px-3 py-1.5 rounded-full bg-sage/40">
                      ✓ Reviewed
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Review Modal */}
      <AnimatePresence>
        {reviewModalOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/50 backdrop-blur-xs">
            <motion.form
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onSubmit={handleReviewSubmit}
              className="bg-white rounded-3xl max-w-md w-full p-6 border border-beige shadow-elevated space-y-4"
            >
              <h3 className="text-lg font-extrabold text-forest">
                Rate {reviewModalOrder.restaurant_name}
              </h3>
              <p className="text-xs text-warmgrey">Order {reviewModalOrder.order_number}</p>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-charcoal">Food Quality Rating</label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setFoodRating(n)}
                      className="p-1.5 rounded-xl bg-cream border border-beige"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          n <= foodRating ? 'fill-mutedorange text-mutedorange' : 'text-warmgrey'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-charcoal">Restaurant & Packaging Rating</label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRestaurantRating(n)}
                      className="p-1.5 rounded-xl bg-cream border border-beige"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          n <= restaurantRating ? 'fill-mutedorange text-mutedorange' : 'text-warmgrey'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-charcoal mb-1">Your Review</label>
                <textarea
                  required
                  minLength={3}
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How was the taste, temperature, and delivery?"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOrder(null)}
                  className="px-4 py-2 rounded-full border border-beige text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-forest hover:bg-emerald text-white text-xs font-bold"
                >
                  Submit Review
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </PageShell>
  )
}
