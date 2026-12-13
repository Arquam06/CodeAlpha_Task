import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  Check,
  DollarSign,
  Download,
  Eye,
  EyeOff,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react'
import { AnimatedCounter, PageShell } from '../components/MotionPrimitives'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { adminApi, discoveryApi, getStoredToken } from '../services/api'
import type { Category, Coupon, Order, Restaurant, Review, User } from '../types'

export function AdminDashboard() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [tab, setTab] = useState<'overview' | 'restaurants' | 'users' | 'orders' | 'platform'>('overview')
  const [days, setDays] = useState(14)
  const [overview, setOverview] = useState<any>(null)
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [restFilter, setRestFilter] = useState('all')
  const [usersList, setUsersList] = useState<User[]>([])
  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('all')
  const [orders, setOrders] = useState<Order[]>([])
  const [orderSearch, setOrderSearch] = useState('')
  const [orderFilter, setOrderFilter] = useState('all')
  const [categories, setCategories] = useState<Category[]>([])
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [settingsList, setSettingsList] = useState<any[]>([])

  const [newCategoryName, setNewCategoryName] = useState('')
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    title: '',
    discount_type: 'percent',
    discount_value: '15',
    min_order_amount: '15',
  })

  const loadOverview = async () => {
    try {
      const ov = await adminApi.overview(days)
      setOverview(ov)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin overview', 'error')
    }
  }

  const loadRestaurants = async () => {
    try {
      setRestaurants(await adminApi.listRestaurants(restFilter))
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load restaurants', 'error')
    }
  }

  const loadUsers = async () => {
    try {
      setUsersList(await adminApi.listUsers(userSearch, userRoleFilter))
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load users', 'error')
    }
  }

  const loadOrders = async () => {
    try {
      setOrders(await adminApi.listOrders(orderFilter, orderSearch))
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load orders', 'error')
    }
  }

  const loadPlatform = async () => {
    try {
      const [cats, coups, revs, sets] = await Promise.all([
        discoveryApi.categories(),
        adminApi.listCoupons(),
        adminApi.listReviews(),
        adminApi.listSettings(),
      ])
      setCategories(cats)
      setCoupons(coups)
      setReviews(revs)
      setSettingsList(sets)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load platform controls', 'error')
    }
  }

  useEffect(() => {
    if (!user || user.role !== 'admin') return
    loadOverview()
    loadRestaurants()
    loadUsers()
    loadOrders()
    loadPlatform()
  }, [user])

  useEffect(() => {
    if (user?.role === 'admin') loadOverview()
  }, [days])

  useEffect(() => {
    if (user?.role === 'admin') loadRestaurants()
  }, [restFilter])

  useEffect(() => {
    if (user?.role === 'admin') loadUsers()
  }, [userSearch, userRoleFilter])

  useEffect(() => {
    if (user?.role === 'admin') loadOrders()
  }, [orderFilter, orderSearch])

  if (!user || user.role !== 'admin') {
    return (
      <PageShell className="max-w-xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-extrabold text-forest">Super Admin Access Required</h2>
        <Link to="/auth" className="inline-block mt-5 px-6 py-2.5 rounded-full bg-forest text-white text-sm font-bold">
          Sign In
        </Link>
      </PageShell>
    )
  }

  const handleDownloadCsv = async () => {
    try {
      const res = await fetch(adminApi.exportOrdersCsvUrl(), {
        headers: { Authorization: `Bearer ${getStoredToken()}` },
      })
      if (!res.ok) throw new Error('Failed to export CSV')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'dineflow-orders-report.csv'
      a.click()
      URL.revokeObjectURL(url)
      showToast('Orders CSV report downloaded!', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Download failed', 'error')
    }
  }

  const handleRestaurantStatus = async (id: number, status: string) => {
    await adminApi.updateRestaurantStatus(id, status)
    showToast(`Restaurant marked ${status}`, 'success')
    loadRestaurants()
    loadOverview()
  }

  const handleUserToggle = async (u: User) => {
    try {
      await adminApi.updateUser(u.id, { is_active: !u.is_active })
      showToast(`User ${!u.is_active ? 'activated' : 'suspended'}`, 'info')
      loadUsers()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cannot update user', 'error')
    }
  }

  const handleUserRole = async (u: User, role: string) => {
    await adminApi.updateUser(u.id, { role })
    showToast(`Updated ${u.full_name} to ${role}`, 'success')
    loadUsers()
  }

  const handleRefundOrder = async (orderId: number) => {
    await adminApi.refundOrder(orderId)
    showToast('Refund processed and order updated.', 'info')
    loadOrders()
    loadOverview()
  }

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCategoryName.trim()) return
    try {
      await adminApi.createCategory({ name: newCategoryName.trim() })
      setNewCategoryName('')
      showToast('Category added!', 'success')
      loadPlatform()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed', 'error')
    }
  }

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await adminApi.createCoupon({
        code: newCoupon.code,
        title: newCoupon.title,
        discount_type: newCoupon.discount_type,
        discount_value: Number(newCoupon.discount_value),
        min_order_amount: Number(newCoupon.min_order_amount),
      })
      setNewCoupon({ code: '', title: '', discount_type: 'percent', discount_value: '15', min_order_amount: '15' })
      showToast('Coupon created!', 'success')
      loadPlatform()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create coupon', 'error')
    }
  }

  const handleToggleReview = async (rev: Review) => {
    await adminApi.toggleReview(rev.id, !rev.is_visible)
    loadPlatform()
  }

  const kpis = overview?.kpis

  return (
    <PageShell className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-forest text-white text-[11px] font-extrabold uppercase">
            <ShieldCheck className="w-3 h-3 text-mutedorange" /> Super Admin Console
          </span>
          <h1 className="text-3xl font-extrabold text-forest mt-1">DineFlow Platform Governance</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 bg-white p-1.5 rounded-full border border-beige">
            {[
              { id: 'overview', label: 'Analytics' },
              { id: 'restaurants', label: `Restaurants (${restaurants.length})` },
              { id: 'users', label: `Users (${usersList.length})` },
              { id: 'orders', label: `Orders (${orders.length})` },
              { id: 'platform', label: 'Platform & Moderation' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  tab === t.id ? 'bg-forest text-white' : 'text-charcoal hover:bg-cream'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald hover:bg-forest text-white text-xs font-bold shadow-soft"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && kpis && (
        <div className="space-y-6">
          <div className="flex items-center justify-end gap-2">
            <span className="text-xs font-bold text-warmgrey">Window:</span>
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1 rounded-full text-xs font-bold ${
                  days === d ? 'bg-forest text-white' : 'bg-white border border-beige'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Customers', value: kpis.total_customers, icon: Users },
              { label: 'Restaurants', value: kpis.total_restaurants, icon: Store },
              { label: 'Pending Approvals', value: kpis.pending_approvals, icon: ShieldCheck },
              { label: 'Active Couriers', value: kpis.active_delivery_partners, icon: Truck },
              { label: 'Total Orders', value: kpis.total_orders, icon: Package },
              { label: 'Platform Revenue', value: kpis.total_revenue, prefix: '$', dec: 2, icon: DollarSign },
            ].map((card) => (
              <div key={card.label} className="rounded-3xl bg-white border border-beige p-4 shadow-card">
                <div className="w-8 h-8 rounded-xl bg-sage/60 text-forest flex items-center justify-center mb-2">
                  <card.icon className="w-4 h-4" />
                </div>
                <p className="text-xs text-warmgrey font-medium">{card.label}</p>
                <p className="text-2xl font-extrabold text-forest mt-0.5">
                  <AnimatedCounter value={card.value} prefix={card.prefix || ''} decimals={card.dec || 0} />
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-3xl bg-white border border-beige p-6 shadow-card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-base text-forest">Platform Revenue & Orders</h3>
                <span className="text-xs font-bold text-emerald">
                  Completion Rate: {kpis.completion_rate}%
                </span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.daily_series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F2EBDD" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#858B87' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#858B87' }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="revenue" stroke="#183D35" fill="#DDEBE2" strokeWidth={2.5} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-white border border-beige p-6 shadow-card">
              <h3 className="font-bold text-base text-forest mb-4">Restaurant Revenue Share</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.restaurant_performance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F2EBDD" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="revenue" fill="#23856D" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Activity Logs */}
          <div className="rounded-3xl bg-white border border-beige p-6 shadow-card">
            <h3 className="font-bold text-base text-forest mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald" /> Recent Platform Activity
            </h3>
            <div className="divide-y divide-beige/70 text-xs">
              {overview.recent_activities.map((a: any) => (
                <div key={a.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-forest">{a.action}</span>
                    <span className="text-warmgrey ml-2">
                      [{a.entity_type} #{a.entity_id}] {a.details}
                    </span>
                  </div>
                  <span className="text-warmgrey">{new Date(a.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Restaurants Tab */}
      {tab === 'restaurants' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['all', 'pending', 'approved', 'suspended', 'rejected'].map((st) => (
              <button
                key={st}
                onClick={() => setRestFilter(st)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize ${
                  restFilter === st ? 'bg-forest text-white' : 'bg-white border border-beige'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {restaurants.map((r) => (
              <div key={r.id} className="rounded-3xl bg-white border border-beige p-5 shadow-card flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-base text-forest">{r.name}</h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase ${
                        r.status === 'approved'
                          ? 'bg-sage text-forest'
                          : r.status === 'pending'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-warmgrey mt-1">
                    {r.cuisine_type} · {r.address} ({r.city})
                  </p>
                  <p className="text-xs text-charcoal mt-2">{r.description}</p>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-beige">
                  {r.status !== 'approved' && (
                    <button
                      onClick={() => handleRestaurantStatus(r.id, 'approved')}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-forest hover:bg-emerald text-white text-xs font-bold"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}
                  {r.status === 'pending' && (
                    <button
                      onClick={() => handleRestaurantStatus(r.id, 'rejected')}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-bold"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  )}
                  {r.status === 'approved' && (
                    <button
                      onClick={() => handleRestaurantStatus(r.id, 'suspended')}
                      className="px-3.5 py-1.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold"
                    >
                      Suspend
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Users Tab */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-warmgrey absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full pl-10 pr-3 py-2 rounded-full bg-white border border-beige text-xs"
              />
            </div>
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="px-4 py-2 rounded-full bg-white border border-beige text-xs font-bold"
            >
              <option value="all">All Roles</option>
              <option value="customer">Customer</option>
              <option value="owner">Owner</option>
              <option value="delivery">Delivery</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="rounded-3xl bg-white border border-beige overflow-hidden shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-cream border-b border-beige text-warmgrey uppercase">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige/70">
                  {usersList.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-bold text-charcoal">{u.full_name}</td>
                      <td className="px-4 py-3 text-warmgrey">{u.email}</td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => handleUserRole(u, e.target.value)}
                          className="px-2.5 py-1 rounded-full bg-cream border border-beige text-xs font-bold"
                        >
                          <option value="customer">customer</option>
                          <option value="owner">owner</option>
                          <option value="delivery">delivery</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            u.is_active ? 'bg-sage text-forest' : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleUserToggle(u)}
                          className="px-3 py-1 rounded-full border border-beige hover:border-emerald font-bold"
                        >
                          {u.is_active ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search by order #..."
              className="px-4 py-2 rounded-full bg-white border border-beige text-xs"
            />
            <select
              value={orderFilter}
              onChange={(e) => setOrderFilter(e.target.value)}
              className="px-4 py-2 rounded-full bg-white border border-beige text-xs font-bold"
            >
              <option value="all">All Statuses</option>
              <option value="placed">Placed</option>
              <option value="accepted">Accepted</option>
              <option value="preparing">Preparing</option>
              <option value="ready_for_pickup">Ready for Pickup</option>
              <option value="out_for_delivery">Out for Delivery</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="rounded-3xl bg-white border border-beige overflow-hidden shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-cream border-b border-beige text-warmgrey uppercase">
                  <tr>
                    <th className="px-4 py-3">Order #</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Restaurant</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige/70">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-mono font-bold text-forest">{o.order_number}</td>
                      <td className="px-4 py-3">{o.customer_name}</td>
                      <td className="px-4 py-3">{o.restaurant_name}</td>
                      <td className="px-4 py-3 uppercase font-bold">{o.status.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3 uppercase">
                        {o.payment_method} ({o.payment_status})
                      </td>
                      <td className="px-4 py-3 font-extrabold text-forest">${o.total_amount.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right">
                        {o.status !== 'cancelled' && (
                          <button
                            onClick={() => handleRefundOrder(o.id)}
                            className="px-3 py-1 rounded-full bg-red-50 text-red-700 font-bold hover:bg-red-100"
                          >
                            Cancel & Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Platform & Moderation Tab */}
      {tab === 'platform' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Categories */}
          <div className="rounded-3xl bg-white border border-beige p-6 shadow-card space-y-4">
            <h3 className="font-bold text-base text-forest">Cuisine Categories</h3>
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="New category name (e.g. Thai)"
                className="flex-1 px-3.5 py-2 rounded-xl bg-cream border border-beige text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-forest text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cream border border-beige text-xs font-bold text-forest"
                >
                  {c.name}
                  <button
                    onClick={async () => {
                      await adminApi.deleteCategory(c.id)
                      loadPlatform()
                    }}
                    className="text-warmgrey hover:text-red-600"
                    aria-label={`Delete ${c.name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Coupons */}
          <div className="rounded-3xl bg-white border border-beige p-6 shadow-card space-y-4">
            <h3 className="font-bold text-base text-forest flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-emerald" /> Promotional Coupons
            </h3>
            <form onSubmit={handleAddCoupon} className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={newCoupon.code}
                onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                placeholder="CODE (e.g. SAVE15)"
                className="px-3 py-2 rounded-xl bg-cream border border-beige text-xs uppercase"
              />
              <input
                type="text"
                required
                value={newCoupon.title}
                onChange={(e) => setNewCoupon({ ...newCoupon, title: e.target.value })}
                placeholder="Title"
                className="px-3 py-2 rounded-xl bg-cream border border-beige text-xs"
              />
              <select
                value={newCoupon.discount_type}
                onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })}
                className="px-3 py-2 rounded-xl bg-cream border border-beige text-xs"
              >
                <option value="percent">Percent (%)</option>
                <option value="flat">Flat ($)</option>
              </select>
              <input
                type="number"
                required
                value={newCoupon.discount_value}
                onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })}
                placeholder="Value"
                className="px-3 py-2 rounded-xl bg-cream border border-beige text-xs"
              />
              <button
                type="submit"
                className="col-span-2 py-2 rounded-full bg-forest text-white text-xs font-bold"
              >
                Create Coupon
              </button>
            </form>
            <div className="space-y-2">
              {coupons.map((cp) => (
                <div key={cp.id} className="flex items-center justify-between px-3 py-2 rounded-xl bg-cream text-xs">
                  <div>
                    <span className="font-mono font-extrabold text-forest">{cp.code}</span>
                    <span className="text-warmgrey ml-2">
                      {cp.title} · Used {cp.used_count}×
                    </span>
                  </div>
                  <button
                    onClick={async () => {
                      await adminApi.deleteCoupon(cp.id)
                      loadPlatform()
                    }}
                    className="text-red-600 font-bold"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Review Moderation */}
          <div className="lg:col-span-2 rounded-3xl bg-white border border-beige p-6 shadow-card space-y-4">
            <h3 className="font-bold text-base text-forest">Customer Review Moderation</h3>
            <div className="space-y-2.5">
              {reviews.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl bg-cream/70 border border-beige p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-forest">
                      {r.customer_name} → {r.restaurant_name} ({r.restaurant_rating}/5 ★)
                    </p>
                    <p className="text-charcoal mt-1">{r.comment}</p>
                  </div>
                  <button
                    onClick={() => handleToggleReview(r)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-bold ${
                      r.is_visible ? 'bg-sage text-forest' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {r.is_visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {r.is_visible ? 'Visible' : 'Hidden'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Platform Settings */}
          <div className="lg:col-span-2 rounded-3xl bg-white border border-beige p-6 shadow-card space-y-3">
            <h3 className="font-bold text-base text-forest">Platform Configuration Settings</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {settingsList.map((s) => (
                <div key={s.id} className="rounded-2xl bg-cream p-3.5 border border-beige text-xs">
                  <p className="font-mono font-bold text-forest">{s.key}</p>
                  <p className="text-warmgrey mt-0.5">{s.description}</p>
                  <input
                    type="text"
                    defaultValue={s.value}
                    onBlur={async (e) => {
                      if (e.target.value !== s.value) {
                        await adminApi.upsertSetting({ key: s.key, value: e.target.value })
                        showToast(`Updated ${s.key}`, 'success')
                      }
                    }}
                    className="mt-2 w-full px-3 py-1.5 rounded-xl bg-white border border-beige font-semibold"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </PageShell>
  )
}
