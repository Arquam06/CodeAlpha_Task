import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Filter, Search, SlidersHorizontal, X } from 'lucide-react'
import { PageShell, SkeletonCard } from '../components/MotionPrimitives'
import { RestaurantCard } from '../components/RestaurantCard'
import { useAuth } from '../context/AuthContext'
import { discoveryApi } from '../services/api'
import type { Restaurant } from '../types'

const CUISINES = ['All', 'Mediterranean', 'Japanese', 'Indian', 'American', 'Pizza', 'Burgers', 'Desserts']
const PRICE_TIERS = ['all', '$', '$$', '$$$']

export function RestaurantsPage() {
  const { location } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [cuisine, setCuisine] = useState(searchParams.get('cuisine') || 'All')
  const [dietary, setDietary] = useState(searchParams.get('dietary') || 'all')
  const [priceTier, setPriceTier] = useState(searchParams.get('price_tier') || 'all')
  const [minRating, setMinRating] = useState(searchParams.get('min_rating') || '')
  const [openOnly, setOpenOnly] = useState(false)
  const [sortBy, setSortBy] = useState(searchParams.get('sort_by') || 'rating')

  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const urlSearch = searchParams.get('search')
    if (urlSearch !== null) setSearch(urlSearch)
  }, [searchParams])

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await discoveryApi.restaurants({
          search: search.trim() || undefined,
          city: location !== 'All Areas' ? location : undefined,
          cuisine: cuisine !== 'All' ? cuisine : undefined,
          dietary: dietary !== 'all' ? dietary : undefined,
          price_tier: priceTier !== 'all' ? priceTier : undefined,
          min_rating: minRating ? Number(minRating) : undefined,
          open_only: openOnly || undefined,
          sort_by: sortBy,
        })
        if (active) setRestaurants(data)
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load restaurants.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [search, location, cuisine, dietary, priceTier, minRating, openOnly, sortBy])

  const resetFilters = () => {
    setSearch('')
    setCuisine('All')
    setDietary('all')
    setPriceTier('all')
    setMinRating('')
    setOpenOnly(false)
    setSortBy('rating')
    setSearchParams({})
  }

  return (
    <PageShell className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald">Restaurant Discovery</p>
          <h1 className="text-3xl font-extrabold text-forest mt-1">Explore Kitchens Near You</h1>
          <p className="text-sm text-warmgrey mt-1">
            Filter by cuisine, dietary preference, price tier, rating, and delivery speed.
          </p>
        </div>
        <button
          onClick={resetFilters}
          className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-beige text-xs font-bold text-charcoal hover:border-emerald"
        >
          <X className="w-3.5 h-3.5" /> Clear All Filters
        </button>
      </div>

      {/* Filter Bar */}
      <div className="rounded-3xl bg-white border border-beige p-5 shadow-card mb-8 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-warmgrey absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search restaurant name or dish..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-cream border border-beige text-sm focus:outline-none focus:border-emerald"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Dietary filter"
              value={dietary}
              onChange={(e) => setDietary(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm font-medium focus:outline-none focus:border-emerald"
            >
              <option value="all">All Diets</option>
              <option value="veg">Veg Options</option>
              <option value="non_veg">Non-Veg</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Minimum rating"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm font-medium focus:outline-none focus:border-emerald"
            >
              <option value="">Any Rating</option>
              <option value="4.0">4.0+ Stars</option>
              <option value="4.5">4.5+ Stars</option>
              <option value="4.8">4.8+ Stars</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <div className="flex items-center gap-2 bg-cream border border-beige rounded-2xl px-3.5 py-2.5">
              <SlidersHorizontal className="w-4 h-4 text-emerald shrink-0" />
              <select
                aria-label="Sort restaurants"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-forest focus:outline-none"
              >
                <option value="rating">Sort: Top Rated</option>
                <option value="delivery_time">Sort: Fastest Delivery</option>
                <option value="delivery_fee">Sort: Lowest Delivery Fee</option>
                <option value="name">Sort: Name (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Cuisine + Price + Open Now pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-beige/70">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-warmgrey mr-1">
              <Filter className="w-3.5 h-3.5" /> Cuisine:
            </span>
            {CUISINES.map((c) => (
              <button
                key={c}
                onClick={() => setCuisine(c)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                  cuisine === c ? 'bg-forest text-white' : 'bg-cream text-charcoal hover:bg-beige'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full bg-cream p-1 border border-beige">
              {PRICE_TIERS.map((tier) => (
                <button
                  key={tier}
                  onClick={() => setPriceTier(tier)}
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold transition-colors ${
                    priceTier === tier ? 'bg-emerald text-white' : 'text-charcoal'
                  }`}
                >
                  {tier === 'all' ? 'Any $' : tier}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cream border border-beige text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={(e) => setOpenOnly(e.target.checked)}
                className="accent-emerald"
              />
              Open Now
            </label>
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <SkeletonCard key={idx} />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-3xl bg-red-50 border border-red-200 p-10 text-center">
          <h3 className="text-lg font-bold text-red-900">Unable to load restaurants</h3>
          <p className="text-sm text-red-700 mt-1">{error}</p>
          <button
            onClick={resetFilters}
            className="mt-4 px-5 py-2.5 rounded-full bg-forest text-white text-sm font-bold hover:bg-emerald"
          >
            Retry
          </button>
        </div>
      ) : restaurants.length === 0 ? (
        <div className="rounded-3xl bg-white border border-beige p-12 text-center">
          <h3 className="text-lg font-bold text-forest">No restaurants match those filters</h3>
          <p className="text-sm text-warmgrey mt-1">Try clearing your search or broadening the cuisine and rating filters.</p>
          <button
            onClick={resetFilters}
            className="mt-4 px-5 py-2.5 rounded-full bg-forest text-white text-sm font-bold hover:bg-emerald"
          >
            Show All Restaurants
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {restaurants.map((r) => (
            <RestaurantCard key={r.id} restaurant={r} />
          ))}
        </div>
      )}
    </PageShell>
  )
}
