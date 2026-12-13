import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Copy,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react'
import { DishCard } from '../components/DishCard'
import { PageShell, SkeletonCard } from '../components/MotionPrimitives'
import { RestaurantCard } from '../components/RestaurantCard'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { discoveryApi, resolveMediaUrl } from '../services/api'
import type { Category, MenuItem, Offer, Restaurant, Review } from '../types'

export function HomePage() {
  const { location } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [heroSearch, setHeroSearch] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [offers, setOffers] = useState<Offer[]>([])
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [trendingDishes, setTrendingDishes] = useState<MenuItem[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const [cats, offs, rests, dishes, revs] = await Promise.all([
          discoveryApi.categories(),
          discoveryApi.offers(),
          discoveryApi.restaurants({ city: location !== 'All Areas' ? location : undefined }),
          discoveryApi.trendingDishes({ limit: 8 }),
          discoveryApi.recentReviews(),
        ])
        if (!active) return
        setCategories(cats)
        setOffers(offs)
        setRestaurants(rests)
        setTrendingDishes(dishes)
        setReviews(revs)
      } catch (err) {
        if (!active) return
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load DineFlow catalog. Please check that the backend server is running.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [location, retryTick])

  const handleCategorySelect = async (slug: string) => {
    const next = selectedCategory === slug ? '' : slug
    setSelectedCategory(next)
    try {
      const dishes = await discoveryApi.trendingDishes({
        limit: 8,
        category_slug: next || undefined,
      })
      setTrendingDishes(dishes)
    } catch {
      // silent
    }
  }

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(heroSearch.trim() ? `/restaurants?search=${encodeURIComponent(heroSearch.trim())}` : '/restaurants')
  }

  const copyCoupon = (code?: string | null) => {
    if (!code) return
    navigator.clipboard?.writeText(code)
    showToast(`Coupon ${code} copied! Apply it at checkout.`, 'success')
  }

  const recommendedRestaurants = [...restaurants].sort((a, b) => b.rating_avg - a.rating_avg).slice(0, 3)

  return (
    <PageShell>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-cream via-beige/40 to-sage/40 border-b border-beige">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-18 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sage text-forest text-xs font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-emerald" />
              CURATED MULTI-RESTAURANT ECOSYSTEM
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold text-forest leading-[1.08] tracking-tight">
              Good Food.{' '}
              <span className="text-emerald">Smooth Experience.</span>
            </h1>

            <p className="text-base sm:text-lg text-charcoal/80 max-w-xl leading-relaxed font-body">
              Discover independent kitchens, artisan dishes, and seamless doorstep delivery — backed by live kitchen tracking and verified reviews.
            </p>

            <form
              onSubmit={handleHeroSearch}
              className="flex flex-col sm:flex-row gap-2.5 bg-white p-2 rounded-3xl sm:rounded-full border border-beige shadow-soft max-w-xl"
            >
              <div className="flex-1 flex items-center gap-2.5 pl-4 pr-2">
                <Search className="w-5 h-5 text-emerald shrink-0" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search biryani, wood-fired pizza, ramen..."
                  className="w-full py-2 text-sm text-charcoal placeholder:text-warmgrey focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 rounded-full bg-forest hover:bg-emerald text-white text-sm font-bold transition-colors shrink-0 inline-flex items-center justify-center gap-2"
              >
                Find Food <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-semibold text-charcoal/80">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald" /> {restaurants.length || 4}+ Curated Kitchens
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-mutedorange" /> 25-Min Avg Delivery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald" /> Real-Time Order Lifecycle
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-6 relative"
          >
            <div className="relative rounded-[2rem] overflow-hidden shadow-elevated border-4 border-white aspect-[16/10] bg-beige">
              <img
                src={resolveMediaUrl('/uploads/seed/hero-mediterranean.jpg')}
                alt="Mediterranean harvest bowl spread"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-forest/45 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 flex items-center justify-between gap-3">
                <div className="glass-surface rounded-2xl px-4 py-2.5 border border-white/60 shadow-soft">
                  <p className="text-[11px] font-bold text-emerald uppercase tracking-wider">Featured Kitchen</p>
                  <p className="text-sm font-extrabold text-forest">Olive & Fig Bistro · 4.8 ★</p>
                </div>
                <Link
                  to="/restaurants/olive-and-fig-bistro"
                  className="px-4 py-2.5 rounded-full bg-forest hover:bg-emerald text-white text-xs font-bold shadow-soft transition-colors"
                >
                  Order Now
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Backend Error Banner (only when API fails) */}
      {loadError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="rounded-2xl bg-red-50 border border-red-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-red-800">{loadError}</p>
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="px-4 py-2 rounded-full bg-forest hover:bg-emerald text-white text-xs font-bold transition-colors"
            >
              Retry Connection
            </button>
          </div>
        </div>
      )}

      {/* Categories Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald">Explore Cravings</p>
            <h2 className="text-2xl font-extrabold text-forest mt-0.5">Browse by Category</h2>
          </div>
          {selectedCategory && (
            <button
              onClick={() => handleCategorySelect(selectedCategory)}
              className="text-xs font-bold text-emerald hover:underline"
            >
              Reset filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {categories.map((cat) => {
            const active = selectedCategory === cat.slug
            return (
              <motion.button
                key={cat.id}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleCategorySelect(cat.slug)}
                className={`group rounded-2xl p-3 border text-left transition-all ${
                  active
                    ? 'bg-forest text-white border-forest shadow-soft'
                    : 'bg-white border-beige hover:border-emerald/50'
                }`}
              >
                <div className="h-20 rounded-xl overflow-hidden bg-beige mb-2.5">
                  <img
                    src={resolveMediaUrl(cat.image_url)}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <p className={`text-xs font-bold leading-snug ${active ? 'text-white' : 'text-charcoal'}`}>
                  {cat.name}
                </p>
              </motion.button>
            )
          })}
        </div>
      </section>

      {/* Trending Dishes Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-mutedorange">Fresh From The Pass</p>
            <h2 className="text-2xl font-extrabold text-forest mt-0.5">
              {selectedCategory ? 'Filtered Dishes' : 'Trending Dishes'}
            </h2>
          </div>
          <Link to="/restaurants" className="text-sm font-bold text-emerald hover:underline inline-flex items-center gap-1">
            Full Menu Discovery <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {trendingDishes.map((dish) => (
              <DishCard key={dish.id} dish={dish} />
            ))}
          </div>
        )}
      </section>

      {/* Special Offers Section */}
      {offers.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald">Curated Perks</p>
            <h2 className="text-2xl font-extrabold text-forest mt-0.5">Special Offers & Promo Codes</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className="rounded-3xl bg-forest text-white overflow-hidden grid grid-cols-1 sm:grid-cols-12 shadow-soft"
              >
                <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-mutedorange text-white text-[11px] font-extrabold tracking-wider">
                      <Tag className="w-3 h-3" /> {offer.badge_text}
                    </span>
                    <h3 className="text-xl font-extrabold mt-3 leading-snug">{offer.title}</h3>
                    <p className="text-xs text-sage/85 mt-1.5 leading-relaxed">{offer.subtitle}</p>
                  </div>
                  {offer.coupon_code && (
                    <button
                      onClick={() => copyCoupon(offer.coupon_code)}
                      className="self-start inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold border border-white/20 transition-colors"
                    >
                      Code: <span className="text-mutedorange">{offer.coupon_code}</span>
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="sm:col-span-5 h-44 sm:h-auto bg-emerald/20">
                  <img
                    src={resolveMediaUrl(offer.image_url)}
                    alt={offer.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Popular Restaurants */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald">Local Favorites</p>
            <h2 className="text-2xl font-extrabold text-forest mt-0.5">Popular Restaurants</h2>
          </div>
          <Link to="/restaurants" className="text-sm font-bold text-emerald hover:underline inline-flex items-center gap-1">
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(loading ? [] : restaurants.slice(0, 6)).map((r) => (
            <RestaurantCard key={r.id} restaurant={r} />
          ))}
        </div>
      </section>

      {/* Recommended Kitchens Banner */}
      {recommendedRestaurants.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
          <div className="rounded-[2rem] bg-sage/45 border border-sage p-6 sm:p-8">
            <div className="flex items-center gap-2 text-forest mb-5">
              <Award className="w-5 h-5 text-emerald" />
              <h2 className="text-xl font-extrabold">Top-Rated Recommended Kitchens</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {recommendedRestaurants.map((r) => (
                <Link
                  key={r.id}
                  to={`/restaurants/${r.slug}`}
                  className="bg-white rounded-2xl p-4 border border-beige hover:border-emerald/50 flex items-center gap-4 transition-colors shadow-card"
                >
                  <img
                    src={resolveMediaUrl(r.logo_url)}
                    alt={r.name}
                    className="w-16 h-16 rounded-2xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-forest truncate">{r.name}</h3>
                    <p className="text-xs text-warmgrey truncate">{r.cuisine_type}</p>
                    <div className="flex items-center gap-2 mt-1.5 text-xs font-bold text-charcoal">
                      <span className="inline-flex items-center gap-1 text-emerald">
                        <Star className="w-3.5 h-3.5 fill-mutedorange text-mutedorange" /> {r.rating_avg.toFixed(1)}
                      </span>
                      <span>·</span>
                      <span>{r.avg_prep_mins} min</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Verified Testimonials */}
      {reviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald">Verified Diners</p>
            <h2 className="text-2xl font-extrabold text-forest mt-0.5">What Customers Are Saying</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {reviews.slice(0, 3).map((rev) => (
              <div key={rev.id} className="rounded-3xl bg-white border border-beige p-6 shadow-card flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-1 text-mutedorange mb-3">
                    {Array.from({ length: rev.restaurant_rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-mutedorange" />
                    ))}
                  </div>
                  <p className="text-sm text-charcoal leading-relaxed">“{rev.comment}”</p>
                </div>
                <div className="pt-3 border-t border-beige flex items-center justify-between text-xs">
                  <span className="font-bold text-forest">{rev.customer_name}</span>
                  <span className="text-warmgrey font-medium">{rev.restaurant_name}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* App Promotion Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="rounded-[2rem] bg-gradient-to-r from-forest to-emerald text-white p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-elevated">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
              <Smartphone className="w-3.5 h-3.5 text-mutedorange" /> DINEFLOW ECOSYSTEM
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight">
              Seamless Ordering & Kitchen Operations Anywhere
            </h2>
            <p className="text-sm sm:text-base text-sage/90 max-w-xl leading-relaxed">
              Whether you are ordering lunch, managing incoming kitchen tickets, or delivering across Midtown, DineFlow adapts smoothly across desktop, tablet, and mobile.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/restaurants"
                className="px-6 py-3 rounded-full bg-white text-forest font-bold text-sm hover:bg-cream transition-colors"
              >
                Explore Restaurants
              </Link>
              <Link
                to="/auth?mode=register&role=owner"
                className="px-6 py-3 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold text-sm transition-colors"
              >
                Partner Your Kitchen
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
              <p className="text-2xl font-extrabold text-mutedorange">4.8★</p>
              <p className="text-xs text-sage/85 mt-1">Average kitchen quality across verified orders</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
              <p className="text-2xl font-extrabold text-white">7-Step</p>
              <p className="text-xs text-sage/85 mt-1">Real-time backend order lifecycle tracking</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 col-span-2">
              <p className="text-sm font-bold text-white">4 Role-Isolated Portals</p>
              <p className="text-xs text-sage/85 mt-1">Customer · Restaurant Owner · Delivery Partner · Super Admin</p>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  )
}
