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
  Check,
  ChefHat,
  Clock,
  DollarSign,
  Edit3,
  Package,
  Plus,
  Store,
  Trash2,
  Upload,
  Utensils,
  X,
} from 'lucide-react'
import { AnimatedCounter, PageShell, VegIndicator } from '../components/MotionPrimitives'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { discoveryApi, ownerApi, resolveMediaUrl, uploadsApi } from '../services/api'
import type { Category, MenuItem, Order, Restaurant } from '../types'

export function OwnerDashboard() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [tab, setTab] = useState<'overview' | 'orders' | 'menu' | 'profile'>('overview')
  const [analytics, setAnalytics] = useState<any>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [menu, setMenu] = useState<MenuItem[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [orderFilter, setOrderFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  // Menu form state
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null)
  const [menuFormOpen, setMenuFormOpen] = useState(false)
  const [menuForm, setMenuForm] = useState({
    name: '',
    description: '',
    price: '14.50',
    category_id: '',
    image_url: '/uploads/seed/hero-mediterranean.jpg',
    is_veg: true,
    is_available: true,
    is_popular: false,
    is_recommended: false,
    prep_mins: '15',
  })

  const [rejectOrderId, setRejectOrderId] = useState<number | null>(null)
  const [rejectReason, setRejectReason] = useState('Kitchen is currently at capacity.')

  const loadAll = async () => {
    if (!user || user.role !== 'owner') return
    try {
      const [ana, ords, mItems, cats, rest] = await Promise.all([
        ownerApi.analytics(14),
        ownerApi.listOrders(orderFilter),
        ownerApi.listMenu(),
        discoveryApi.categories(),
        ownerApi.getRestaurant(),
      ])
      setAnalytics(ana)
      setOrders(ords)
      setMenu(mItems)
      setCategories(cats)
      setRestaurant(rest)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load dashboard', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [user, orderFilter])

  if (!user || user.role !== 'owner') {
    return (
      <PageShell className="max-w-xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-extrabold text-forest">Restaurant Owner Access Required</h2>
        <p className="text-sm text-warmgrey mt-2">Sign in with a restaurant owner account to access this portal.</p>
        <Link to="/auth" className="inline-block mt-5 px-6 py-2.5 rounded-full bg-forest text-white text-sm font-bold">
          Sign In
        </Link>
      </PageShell>
    )
  }

  const handleOrderTransition = async (orderId: number, status: string, reason?: string) => {
    try {
      await ownerApi.updateOrderStatus(orderId, status, reason)
      showToast(`Order marked ${status.replace(/_/g, ' ')}`, 'success')
      setRejectOrderId(null)
      loadAll()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Transition failed', 'error')
    }
  }

  const openAddMenu = () => {
    setEditingItem(null)
    setMenuForm({
      name: '',
      description: '',
      price: '14.50',
      category_id: categories[0]?.id ? String(categories[0].id) : '',
      image_url: '/uploads/seed/hero-mediterranean.jpg',
      is_veg: true,
      is_available: true,
      is_popular: false,
      is_recommended: false,
      prep_mins: '15',
    })
    setMenuFormOpen(true)
  }

  const openEditMenu = (item: MenuItem) => {
    setEditingItem(item)
    setMenuForm({
      name: item.name,
      description: item.description,
      price: String(item.price),
      category_id: item.category_id ? String(item.category_id) : '',
      image_url: item.image_url || '',
      is_veg: item.is_veg,
      is_available: item.is_available,
      is_popular: item.is_popular,
      is_recommended: item.is_recommended,
      prep_mins: String(item.prep_mins),
    })
    setMenuFormOpen(true)
  }

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault()
    const payload = {
      name: menuForm.name.trim(),
      description: menuForm.description.trim(),
      price: Number(menuForm.price),
      category_id: menuForm.category_id ? Number(menuForm.category_id) : null,
      image_url: menuForm.image_url || null,
      is_veg: menuForm.is_veg,
      is_available: menuForm.is_available,
      is_popular: menuForm.is_popular,
      is_recommended: menuForm.is_recommended,
      prep_mins: Number(menuForm.prep_mins),
    }
    try {
      if (editingItem) {
        await ownerApi.updateMenuItem(editingItem.id, payload)
        showToast('Menu item updated!', 'success')
      } else {
        await ownerApi.createMenuItem(payload)
        showToast('Dish added to menu!', 'success')
      }
      setMenuFormOpen(false)
      loadAll()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save dish', 'error')
    }
  }

  const handleDeleteMenu = async (id: number) => {
    await ownerApi.deleteMenuItem(id)
    showToast('Dish removed.', 'info')
    loadAll()
  }

  const handleToggleAvailability = async (item: MenuItem) => {
    await ownerApi.updateMenuItem(item.id, { is_available: !item.is_available })
    loadAll()
  }

  const handleImageUpload = async (file: File, target: 'dish' | 'logo' | 'cover') => {
    try {
      const res = await uploadsApi.uploadImage(file)
      if (target === 'dish') {
        setMenuForm((f) => ({ ...f, image_url: res.url }))
      } else if (restaurant) {
        const updated = await ownerApi.updateRestaurant(
          target === 'logo' ? { logo_url: res.url } : { cover_url: res.url },
        )
        setRestaurant(updated)
      }
      showToast('Image uploaded!', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error')
    }
  }

  const handleSaveRestaurant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!restaurant) return
    try {
      const updated = await ownerApi.updateRestaurant({
        name: restaurant.name,
        description: restaurant.description,
        cuisine_type: restaurant.cuisine_type,
        address: restaurant.address,
        city: restaurant.city,
        phone: restaurant.phone,
        delivery_fee: Number(restaurant.delivery_fee),
        min_order_amount: Number(restaurant.min_order_amount),
        avg_prep_mins: Number(restaurant.avg_prep_mins),
        is_open: restaurant.is_open,
        operating_hours: restaurant.operating_hours,
      })
      setRestaurant(updated)
      showToast('Restaurant profile saved!', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update restaurant', 'error')
    }
  }

  const kpis = analytics?.kpis

  return (
    <PageShell className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-sage text-forest text-[11px] font-extrabold uppercase">
              Restaurant Owner Portal
            </span>
            {restaurant && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase ${
                  restaurant.status === 'approved'
                    ? 'bg-emerald text-white'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {restaurant.status}
              </span>
            )}
          </div>
          <h1 className="text-3xl font-extrabold text-forest mt-1">
            {restaurant?.name || 'Kitchen Dashboard'}
          </h1>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-full border border-beige">
          {[
            { id: 'overview', label: 'Analytics' },
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'menu', label: `Menu (${menu.length})` },
            { id: 'profile', label: 'Restaurant Profile' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
                tab === t.id ? 'bg-forest text-white' : 'text-charcoal hover:bg-cream'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-3xl bg-white border border-beige animate-pulse" />
      ) : (
        <>
          {tab === 'overview' && kpis && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                {[
                  { label: 'Total Orders', value: kpis.total_orders, icon: Package },
                  { label: "Today's Revenue", value: kpis.today_revenue, prefix: '$', dec: 2, icon: DollarSign },
                  { label: 'Total Revenue', value: kpis.total_revenue, prefix: '$', dec: 2, icon: DollarSign },
                  { label: 'Pending Orders', value: kpis.pending_orders, icon: Clock },
                  { label: 'Completed', value: kpis.completed_orders, icon: Check },
                  { label: 'Menu Items', value: kpis.total_menu_items, icon: Utensils },
                ].map((card) => (
                  <div key={card.label} className="rounded-3xl bg-white border border-beige p-4 shadow-card">
                    <div className="w-8 h-8 rounded-xl bg-sage/60 text-forest flex items-center justify-center mb-2">
                      <card.icon className="w-4 h-4" />
                    </div>
                    <p className="text-xs text-warmgrey font-medium">{card.label}</p>
                    <p className="text-2xl font-extrabold text-forest mt-0.5">
                      <AnimatedCounter
                        value={card.value}
                        prefix={card.prefix || ''}
                        decimals={card.dec || 0}
                      />
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-3xl bg-white border border-beige p-6 shadow-card">
                  <h3 className="font-bold text-base text-forest mb-4">Daily Revenue Trend</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.daily_series}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F2EBDD" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#858B87' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#858B87' }} />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#183D35"
                          fill="#DDEBE2"
                          strokeWidth={2.5}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-3xl bg-white border border-beige p-6 shadow-card">
                  <h3 className="font-bold text-base text-forest mb-4">Top Ordered Dishes</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.popular_dishes} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#F2EBDD" />
                        <XAxis type="number" tick={{ fontSize: 11 }} />
                        <YAxis
                          dataKey="name"
                          type="category"
                          width={120}
                          tick={{ fontSize: 10, fill: '#252A28' }}
                        />
                        <Tooltip />
                        <Bar dataKey="orders" fill="#23856D" radius={[0, 8, 8, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {['all', 'placed', 'accepted', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled'].map(
                  (st) => (
                    <button
                      key={st}
                      onClick={() => setOrderFilter(st)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize ${
                        orderFilter === st ? 'bg-forest text-white' : 'bg-white border border-beige text-charcoal'
                      }`}
                    >
                      {st.replace(/_/g, ' ')}
                    </button>
                  ),
                )}
              </div>

              {orders.length === 0 ? (
                <div className="rounded-3xl bg-white border border-beige p-10 text-center text-sm text-warmgrey">
                  No orders in this status.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {orders.map((o) => (
                    <div key={o.id} className="rounded-3xl bg-white border border-beige p-5 shadow-card space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono font-extrabold text-sm text-forest">{o.order_number}</span>
                          <p className="text-xs text-warmgrey mt-0.5">
                            {o.customer_name} · {new Date(o.placed_at).toLocaleString()}
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-sage/60 text-forest text-[11px] font-extrabold uppercase">
                          {o.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="rounded-2xl bg-cream p-3 space-y-1 text-xs">
                        {o.items.map((it) => (
                          <div key={it.id} className="flex justify-between">
                            <span>
                              {it.quantity}× {it.item_name_snapshot}
                            </span>
                            <span className="font-bold">${it.line_total.toFixed(2)}</span>
                          </div>
                        ))}
                        {o.special_instructions && (
                          <p className="text-[11px] text-mutedorange font-semibold pt-1">
                            Note: {o.special_instructions}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="font-extrabold text-forest">${o.total_amount.toFixed(2)}</span>
                        <div className="flex flex-wrap gap-2">
                          {o.status === 'placed' && (
                            <>
                              <button
                                onClick={() => handleOrderTransition(o.id, 'accepted')}
                                className="px-3.5 py-1.5 rounded-full bg-forest hover:bg-emerald text-white text-xs font-bold"
                              >
                                Accept Order
                              </button>
                              <button
                                onClick={() => setRejectOrderId(o.id)}
                                className="px-3.5 py-1.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-bold"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {o.status === 'accepted' && (
                            <button
                              onClick={() => handleOrderTransition(o.id, 'preparing')}
                              className="px-3.5 py-1.5 rounded-full bg-emerald text-white text-xs font-bold inline-flex items-center gap-1"
                            >
                              <ChefHat className="w-3.5 h-3.5" /> Start Preparing
                            </button>
                          )}
                          {o.status === 'preparing' && (
                            <button
                              onClick={() => handleOrderTransition(o.id, 'ready_for_pickup')}
                              className="px-3.5 py-1.5 rounded-full bg-mutedorange text-white text-xs font-bold"
                            >
                              Mark Ready for Pickup
                            </button>
                          )}
                        </div>
                      </div>

                      {rejectOrderId === o.id && (
                        <div className="pt-2 border-t border-beige flex gap-2">
                          <input
                            type="text"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            className="flex-1 px-3 py-1.5 rounded-xl bg-cream border border-beige text-xs"
                            placeholder="Reason for rejection"
                          />
                          <button
                            onClick={() => handleOrderTransition(o.id, 'cancelled', rejectReason)}
                            className="px-3 py-1.5 rounded-xl bg-red-700 text-white text-xs font-bold"
                          >
                            Confirm
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'menu' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-extrabold text-forest">Menu Catalog</h2>
                <button
                  onClick={openAddMenu}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest hover:bg-emerald text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" /> Add Dish
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {menu.map((item) => (
                  <div key={item.id} className="rounded-3xl bg-white border border-beige overflow-hidden shadow-card flex flex-col">
                    <div className="h-36 bg-beige relative">
                      <img
                        src={resolveMediaUrl(item.image_url)}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        onClick={() => handleToggleAvailability(item)}
                        className={`absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                          item.is_available ? 'bg-forest text-white' : 'bg-red-700 text-white'
                        }`}
                      >
                        {item.is_available ? 'Available' : 'Paused'}
                      </button>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-bold text-sm text-charcoal truncate">
                            <VegIndicator isVeg={item.is_veg} />
                            {item.name}
                          </span>
                          <span className="font-extrabold text-sm text-forest">${item.price.toFixed(2)}</span>
                        </div>
                        <p className="text-xs text-warmgrey mt-1 line-clamp-2">{item.description}</p>
                      </div>
                      <div className="flex justify-end gap-2 pt-2 border-t border-beige/70">
                        <button
                          onClick={() => openEditMenu(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-cream border border-beige text-xs font-bold text-forest"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          onClick={() => handleDeleteMenu(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-50 text-xs font-bold text-red-700"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'profile' && restaurant && (
            <form onSubmit={handleSaveRestaurant} className="rounded-3xl bg-white border border-beige p-6 shadow-card space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="font-bold text-lg text-forest flex items-center gap-2">
                  <Store className="w-5 h-5 text-emerald" /> Restaurant Settings & Branding
                </h2>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-cream border border-beige text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restaurant.is_open}
                    onChange={(e) => setRestaurant({ ...restaurant, is_open: e.target.checked })}
                    className="accent-emerald"
                  />
                  Currently Open for Orders
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">Logo Image</label>
                  <div className="flex items-center gap-3">
                    <img
                      src={resolveMediaUrl(restaurant.logo_url)}
                      alt="Logo"
                      className="w-14 h-14 rounded-2xl object-cover border border-beige"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-cream border border-beige text-xs font-bold cursor-pointer hover:border-emerald">
                      <Upload className="w-3.5 h-3.5" /> Upload Logo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'logo')}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Cover Banner</label>
                  <div className="flex items-center gap-3">
                    <img
                      src={resolveMediaUrl(restaurant.cover_url)}
                      alt="Cover"
                      className="w-24 h-14 rounded-2xl object-cover border border-beige"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-cream border border-beige text-xs font-bold cursor-pointer hover:border-emerald">
                      <Upload className="w-3.5 h-3.5" /> Upload Cover
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'cover')}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">Restaurant Name</label>
                  <input
                    type="text"
                    value={restaurant.name}
                    onChange={(e) => setRestaurant({ ...restaurant, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Cuisine Type</label>
                  <input
                    type="text"
                    value={restaurant.cuisine_type}
                    onChange={(e) => setRestaurant({ ...restaurant, cuisine_type: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={restaurant.description}
                    onChange={(e) => setRestaurant({ ...restaurant, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Delivery Fee ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={restaurant.delivery_fee}
                    onChange={(e) => setRestaurant({ ...restaurant, delivery_fee: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Min Order ($)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={restaurant.min_order_amount}
                    onChange={(e) => setRestaurant({ ...restaurant, min_order_amount: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Address</label>
                  <input
                    type="text"
                    value={restaurant.address}
                    onChange={(e) => setRestaurant({ ...restaurant, address: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Operating Hours (JSON or text)</label>
                  <input
                    type="text"
                    value={restaurant.operating_hours}
                    onChange={(e) => setRestaurant({ ...restaurant, operating_hours: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-full bg-forest hover:bg-emerald text-white text-sm font-bold"
              >
                Save Restaurant Settings
              </button>
            </form>
          )}
        </>
      )}

      {/* Menu Modal */}
      {menuFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/50 backdrop-blur-xs">
          <form
            onSubmit={handleSaveMenu}
            className="bg-white rounded-3xl max-w-lg w-full p-6 border border-beige shadow-elevated space-y-3.5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-forest">
                {editingItem ? 'Edit Menu Item' : 'Add New Dish'}
              </h3>
              <button type="button" onClick={() => setMenuFormOpen(false)} className="p-1 text-warmgrey">
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              required
              value={menuForm.name}
              onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
              placeholder="Dish Name"
              className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
            />
            <textarea
              rows={2}
              value={menuForm.description}
              onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
              placeholder="Dish Description"
              className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                step="0.01"
                required
                value={menuForm.price}
                onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
                placeholder="Price ($)"
                className="px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
              />
              <select
                value={menuForm.category_id}
                onChange={(e) => setMenuForm({ ...menuForm, category_id: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-cream border border-beige text-sm"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="text"
                value={menuForm.image_url}
                onChange={(e) => setMenuForm({ ...menuForm, image_url: e.target.value })}
                placeholder="Image URL"
                className="flex-1 px-3 py-2 rounded-xl bg-cream border border-beige text-xs"
              />
              <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-sage text-forest text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'dish')}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-bold text-charcoal pt-1">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={menuForm.is_veg}
                  onChange={(e) => setMenuForm({ ...menuForm, is_veg: e.target.checked })}
                />
                Vegetarian
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={menuForm.is_available}
                  onChange={(e) => setMenuForm({ ...menuForm, is_available: e.target.checked })}
                />
                Available
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={menuForm.is_popular}
                  onChange={(e) => setMenuForm({ ...menuForm, is_popular: e.target.checked })}
                />
                Popular Badge
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={menuForm.is_recommended}
                  onChange={(e) => setMenuForm({ ...menuForm, is_recommended: e.target.checked })}
                />
                Recommended
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setMenuFormOpen(false)}
                className="px-4 py-2 rounded-full border border-beige text-xs font-bold"
              >
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-full bg-forest text-white text-xs font-bold">
                {editingItem ? 'Save Changes' : 'Create Dish'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PageShell>
  )
}
