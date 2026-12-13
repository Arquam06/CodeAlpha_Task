import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, DollarSign, MapPin, Navigation, PackageCheck, Phone, Star, Truck } from 'lucide-react'
import { AnimatedCounter, PageShell } from '../components/MotionPrimitives'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { deliveryApi } from '../services/api'
import type { Order } from '../types'

export function DeliveryDashboard() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [profile, setProfile] = useState<any>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)

  const loadData = async () => {
    if (!user || user.role !== 'delivery') return
    try {
      const [prof, ords] = await Promise.all([deliveryApi.getProfile(), deliveryApi.listOrders()])
      setProfile(prof)
      setOrders(ords)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load delivery hub', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [user])

  if (!user || user.role !== 'delivery') {
    return (
      <PageShell className="max-w-xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-extrabold text-forest">Delivery Partner Access Required</h2>
        <Link to="/auth" className="inline-block mt-5 px-6 py-2.5 rounded-full bg-forest text-white text-sm font-bold">
          Sign In
        </Link>
      </PageShell>
    )
  }

  const toggleAvailability = async () => {
    if (!profile) return
    const updated = await deliveryApi.updateProfile({ is_available: !profile.is_available })
    setProfile(updated)
    showToast(updated.is_available ? 'You are now Online for deliveries' : 'You are now Offline', 'info')
  }

  const handleAction = async (orderId: number, action: 'claim' | 'pickup' | 'deliver') => {
    try {
      if (action === 'claim') await deliveryApi.claimOrder(orderId)
      else if (action === 'pickup') await deliveryApi.pickupOrder(orderId)
      else await deliveryApi.deliverOrder(orderId)
      showToast('Delivery status updated!', 'success')
      loadData()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed', 'error')
    }
  }

  const activeOrders = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled')
  const historyOrders = orders.filter((o) => o.status === 'delivered')

  return (
    <PageShell className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-sage text-forest text-[11px] font-extrabold uppercase">
            Delivery Partner Hub
          </span>
          <h1 className="text-3xl font-extrabold text-forest mt-1">{user.full_name}</h1>
          {profile && (
            <p className="text-xs text-warmgrey mt-0.5">
              {profile.vehicle_type} · {profile.vehicle_number} · Zone: {profile.zone}
            </p>
          )}
        </div>

        {profile && (
          <button
            onClick={toggleAvailability}
            className={`px-5 py-2.5 rounded-full text-xs font-extrabold transition-colors shadow-soft ${
              profile.is_available ? 'bg-forest text-white' : 'bg-white border border-beige text-charcoal'
            }`}
          >
            {profile.is_available ? '● Online & Accepting Orders' : '○ Offline'}
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-48 rounded-3xl bg-white border border-beige animate-pulse" />
      ) : (
        <>
          {profile && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="rounded-3xl bg-white border border-beige p-5 shadow-card">
                <Truck className="w-5 h-5 text-emerald mb-2" />
                <p className="text-xs text-warmgrey">Active Assignments</p>
                <p className="text-2xl font-extrabold text-forest">
                  <AnimatedCounter value={profile.active_orders} />
                </p>
              </div>
              <div className="rounded-3xl bg-white border border-beige p-5 shadow-card">
                <PackageCheck className="w-5 h-5 text-emerald mb-2" />
                <p className="text-xs text-warmgrey">Completed Deliveries</p>
                <p className="text-2xl font-extrabold text-forest">
                  <AnimatedCounter value={profile.total_deliveries} />
                </p>
              </div>
              <div className="rounded-3xl bg-white border border-beige p-5 shadow-card">
                <DollarSign className="w-5 h-5 text-mutedorange mb-2" />
                <p className="text-xs text-warmgrey">Est. Earnings</p>
                <p className="text-2xl font-extrabold text-forest">
                  <AnimatedCounter value={profile.estimated_earnings} prefix="$" decimals={2} />
                </p>
              </div>
              <div className="rounded-3xl bg-white border border-beige p-5 shadow-card">
                <Star className="w-5 h-5 text-mutedorange mb-2" />
                <p className="text-xs text-warmgrey">Courier Rating</p>
                <p className="text-2xl font-extrabold text-forest">{profile.rating_avg.toFixed(1)} ★</p>
              </div>
            </div>
          )}

          {/* Active & Available Pickups */}
          <section className="space-y-4">
            <h2 className="text-xl font-extrabold text-forest">Active & Ready Pickups</h2>
            {activeOrders.length === 0 ? (
              <div className="rounded-3xl bg-white border border-beige p-8 text-center text-sm text-warmgrey">
                No active deliveries assigned right now. Orders marked Ready for Pickup by kitchens will appear here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activeOrders.map((o) => (
                  <div key={o.id} className="rounded-3xl bg-white border border-beige p-5 shadow-card space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-extrabold text-sm text-forest">{o.order_number}</span>
                      <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold uppercase">
                        {o.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="rounded-2xl bg-cream p-3">
                        <p className="font-bold text-emerald uppercase text-[10px]">Pickup Kitchen</p>
                        <p className="font-bold text-sm text-forest mt-0.5">{o.restaurant_name}</p>
                        <p className="text-warmgrey flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5" /> {o.restaurant_address}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-sage/35 p-3">
                        <p className="font-bold text-forest uppercase text-[10px]">Deliver To</p>
                        <p className="font-bold text-sm text-charcoal mt-0.5">{o.customer_name}</p>
                        <p className="text-charcoal flex items-center gap-1 mt-0.5">
                          <Navigation className="w-3.5 h-3.5 text-emerald" /> {o.address_snapshot?.street},{' '}
                          {o.address_snapshot?.city}
                        </p>
                        {o.customer_phone && (
                          <p className="text-forest font-semibold flex items-center gap-1 mt-1">
                            <Phone className="w-3.5 h-3.5" /> {o.customer_phone}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-beige">
                      <span className="text-xs font-bold text-charcoal">
                        {o.items.reduce((s, i) => s + i.quantity, 0)} items · ${o.total_amount.toFixed(2)} (
                        {o.payment_method === 'cod' ? 'Collect Cash' : 'Prepaid'})
                      </span>

                      <div className="flex gap-2">
                        {o.status === 'ready_for_pickup' && !o.delivery_partner_id && (
                          <button
                            onClick={() => handleAction(o.id, 'claim')}
                            className="px-4 py-2 rounded-full bg-sage text-forest text-xs font-bold"
                          >
                            Claim Order
                          </button>
                        )}
                        {o.status === 'ready_for_pickup' && (
                          <button
                            onClick={() => handleAction(o.id, 'pickup')}
                            className="px-4 py-2 rounded-full bg-forest hover:bg-emerald text-white text-xs font-bold"
                          >
                            Confirm Pickup
                          </button>
                        )}
                        {o.status === 'out_for_delivery' && (
                          <button
                            onClick={() => handleAction(o.id, 'deliver')}
                            className="px-4 py-2 rounded-full bg-emerald hover:bg-forest text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Delivered
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Completed History */}
          <section className="space-y-3">
            <h2 className="text-xl font-extrabold text-forest">Completed Delivery History</h2>
            <div className="rounded-3xl bg-white border border-beige overflow-hidden shadow-card">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-cream border-b border-beige text-warmgrey uppercase">
                    <tr>
                      <th className="px-4 py-3">Order #</th>
                      <th className="px-4 py-3">Restaurant</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Delivered At</th>
                      <th className="px-4 py-3 text-right">Order Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-beige/70">
                    {historyOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-mono font-bold text-forest">{o.order_number}</td>
                        <td className="px-4 py-3 font-medium">{o.restaurant_name}</td>
                        <td className="px-4 py-3">{o.customer_name}</td>
                        <td className="px-4 py-3 text-warmgrey">
                          {o.delivered_at ? new Date(o.delivered_at).toLocaleString() : 'Completed'}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-forest">${o.total_amount.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}
    </PageShell>
  )
}
