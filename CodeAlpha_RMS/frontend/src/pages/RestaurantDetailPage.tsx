import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Clock, MapPin, Phone, Search, Star } from 'lucide-react'
import { DishCard } from '../components/DishCard'
import { PageShell, SkeletonCard } from '../components/MotionPrimitives'
import { discoveryApi, resolveMediaUrl } from '../services/api'
import type { MenuItem, Restaurant, Review } from '../types'

export function RestaurantDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [activeCategory, setActiveCategory] = useState('All')
  const [vegFilter, setVegFilter] = useState<'all' | 'veg' | 'non_veg'>('all')
  const [dishSearch, setDishSearch] = useState('')
  const [activeTab, setActiveTab] = useState<'menu' | 'reviews'>('menu')

  useEffect(() => {
    if (!slug) return
    let active = true
    setLoading(true)
    setError(null)
    discoveryApi
      .restaurantDetail(slug)
      .then((res) => {
        if (!active) return
        setRestaurant(res.restaurant)
        setMenuItems(res.menu_items)
        setReviews(res.reviews)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load restaurant')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [slug])

  const categories = useMemo(() => {
    const names = Array.from(new Set(menuItems.map((m) => m.category_name || 'Specials')))
    return ['All', ...names]
  }, [menuItems])

  const filteredDishes = useMemo(() => {
    return menuItems.filter((item) => {
      if (activeCategory !== 'All' && (item.category_name || 'Specials') !== activeCategory) return false
      if (vegFilter === 'veg' && !item.is_veg) return false
      if (vegFilter === 'non_veg' && item.is_veg) return false
      if (dishSearch.trim()) {
        const q = dishSearch.trim().toLowerCase()
        if (!item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [menuItems, activeCategory, vegFilter, dishSearch])

  if (loading) {
    return (
      <PageShell className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="h-64 rounded-3xl bg-beige/70 animate-pulse mb-8" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </PageShell>
    )
  }

  if (error || !restaurant) {
    return (
      <PageShell className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-extrabold text-forest">Restaurant Unavailable</h2>
        <p className="text-sm text-warmgrey mt-2">{error || 'Could not locate this kitchen.'}</p>
        <Link
          to="/restaurants"
          className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-full bg-forest text-white text-sm font-bold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Restaurants
        </Link>
      </PageShell>
    )
  }

  let hoursText = '09:00 - 23:00'
  try {
    const parsed = JSON.parse(restaurant.operating_hours)
    hoursText = Object.entries(parsed)
      .map(([k, v]) => `${k.replace('_', '–').toUpperCase()}: ${v}`)
      .join(' · ')
  } catch {
    hoursText = restaurant.operating_hours
  }

  return (
    <PageShell className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/restaurants"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald hover:underline mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> All Restaurants
      </Link>

      {/* Hero Header */}
      <div className="rounded-[2rem] bg-white border border-beige overflow-hidden shadow-card mb-8">
        <div className="relative h-56 sm:h-72 bg-beige">
          <img
            src={resolveMediaUrl(restaurant.cover_url)}
            alt={restaurant.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal/70 via-charcoal/20 to-transparent" />
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                restaurant.is_open ? 'bg-emerald text-white' : 'bg-charcoal text-cream'
              }`}
            >
              {restaurant.is_open ? 'Open for Orders' : 'Currently Closed'}
            </span>
          </div>
          <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src={resolveMediaUrl(restaurant.logo_url)}
                alt={restaurant.name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white shadow-lg bg-white"
              />
              <div className="text-white">
                <h1 className="text-2xl sm:text-3xl font-extrabold">{restaurant.name}</h1>
                <p className="text-xs sm:text-sm text-cream/90 mt-0.5">{restaurant.cuisine_type}</p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-forest font-extrabold text-sm self-start sm:self-auto shadow-md">
              <Star className="w-4 h-4 fill-mutedorange text-mutedorange" />
              {restaurant.rating_avg.toFixed(1)}
              <span className="text-xs font-medium text-warmgrey">({restaurant.rating_count} reviews)</span>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <p className="lg:col-span-6 text-sm text-charcoal/85 leading-relaxed">{restaurant.description}</p>
          <div className="lg:col-span-6 flex flex-wrap gap-3 lg:justify-end text-xs font-semibold text-charcoal">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream border border-beige">
              <Clock className="w-3.5 h-3.5 text-emerald" /> {restaurant.avg_prep_mins} mins prep
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream border border-beige">
              <MapPin className="w-3.5 h-3.5 text-emerald" /> {restaurant.address}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream border border-beige">
              <Phone className="w-3.5 h-3.5 text-emerald" /> {restaurant.phone}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sage/50 text-forest">
              Delivery: ${restaurant.delivery_fee.toFixed(2)} · Min ${restaurant.min_order_amount.toFixed(2)}
            </span>
          </div>
          <div className="lg:col-span-12 text-[11px] text-warmgrey font-medium border-t border-beige/70 pt-3">
            Operating Hours: {hoursText}
          </div>
        </div>
      </div>

      {/* Tabs: Menu vs Reviews */}
      <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
        <div className="inline-flex rounded-full bg-white p-1 border border-beige">
          <button
            onClick={() => setActiveTab('menu')}
            className={`px-5 py-2 rounded-full text-sm font-bold transition-colors ${
              activeTab === 'menu' ? 'bg-forest text-white' : 'text-charcoal hover:text-forest'
            }`}
          >
            Menu ({menuItems.length})
          </button>
          <button
            onClick={() => setActiveTab('reviews')}
            className={`px-5 py-2 rounded-full text-sm font-bold transition-colors ${
              activeTab === 'reviews' ? 'bg-forest text-white' : 'text-charcoal hover:text-forest'
            }`}
          >
            Reviews ({reviews.length})
          </button>
        </div>

        {activeTab === 'menu' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-warmgrey absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dishSearch}
                onChange={(e) => setDishSearch(e.target.value)}
                placeholder="Search dishes..."
                className="pl-9 pr-3 py-2 rounded-full bg-white border border-beige text-xs focus:outline-none focus:border-emerald"
              />
            </div>
            <div className="inline-flex rounded-full bg-white p-1 border border-beige">
              {(['all', 'veg', 'non_veg'] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setVegFilter(d)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                    vegFilter === d ? 'bg-emerald text-white' : 'text-charcoal'
                  }`}
                >
                  {d === 'all' ? 'All' : d === 'veg' ? 'Veg Only' : 'Non-Veg'}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {activeTab === 'menu' ? (
        <>
          <div className="flex flex-wrap gap-2 mb-6">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  activeCategory === cat
                    ? 'bg-forest text-white'
                    : 'bg-white border border-beige text-charcoal hover:border-emerald'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredDishes.length === 0 ? (
            <div className="rounded-3xl bg-white border border-beige p-10 text-center text-sm text-warmgrey">
              No dishes match your current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredDishes.map((dish) => (
                <DishCard key={dish.id} dish={dish} showRestaurant={false} />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {reviews.length === 0 ? (
            <div className="rounded-3xl bg-white border border-beige p-10 text-center text-sm text-warmgrey">
              No verified customer reviews yet. Order from {restaurant.name} to be the first to review!
            </div>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="rounded-3xl bg-white border border-beige p-5 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-forest">{rev.customer_name}</p>
                    <p className="text-[11px] text-warmgrey">
                      Verified Order · {new Date(rev.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-bold">
                    <span className="px-2.5 py-1 rounded-full bg-sage/50 text-forest">
                      Food {rev.food_rating}/5 ★
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-cream border border-beige text-forest">
                      Restaurant {rev.restaurant_rating}/5 ★
                    </span>
                  </div>
                </div>
                <p className="text-sm text-charcoal mt-3 leading-relaxed">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      )}
    </PageShell>
  )
}
