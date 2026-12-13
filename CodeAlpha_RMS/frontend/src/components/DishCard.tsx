import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Flame, Minus, Plus, ShoppingBag, Sparkles } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { resolveMediaUrl } from '../services/api'
import type { MenuItem } from '../types'
import { VegIndicator } from './MotionPrimitives'

export function DishCard({ dish, showRestaurant = true }: { dish: MenuItem; showRestaurant?: boolean }) {
  const { addItem } = useCart()
  const [qty, setQty] = useState(1)
  const [adding, setAdding] = useState(false)

  const handleAdd = async () => {
    if (!dish.is_available) return
    setAdding(true)
    await addItem(dish.id, qty)
    setAdding(false)
  }

  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.18 }}
      className="rounded-3xl bg-white border border-beige overflow-hidden shadow-card hover:shadow-soft transition-all flex flex-col"
    >
      <div className="relative h-44 bg-beige overflow-hidden">
        <img
          src={resolveMediaUrl(dish.image_url)}
          alt={dish.name}
          className={`w-full h-full object-cover transition-transform duration-500 hover:scale-105 ${
            !dish.is_available ? 'grayscale opacity-60' : ''
          }`}
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {dish.is_popular && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-forest/90 text-white text-[11px] font-bold">
              <Flame className="w-3 h-3 text-mutedorange" /> Popular
            </span>
          )}
          {dish.is_recommended && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 text-emerald text-[11px] font-bold">
              <Sparkles className="w-3 h-3" /> Chef Pick
            </span>
          )}
        </div>
        {!dish.is_available && (
          <div className="absolute inset-0 bg-charcoal/40 flex items-center justify-center">
            <span className="px-3 py-1 rounded-full bg-charcoal text-white text-xs font-bold">
              Currently Unavailable
            </span>
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <VegIndicator isVeg={dish.is_veg} />
              <h3 className="font-bold text-sm sm:text-base text-charcoal leading-snug truncate">{dish.name}</h3>
            </div>
            <span className="font-extrabold text-sm sm:text-base text-forest shrink-0">
              ${dish.price.toFixed(2)}
            </span>
          </div>

          {showRestaurant && dish.restaurant_name && (
            <Link
              to={`/restaurants`}
              className="inline-block text-xs font-semibold text-emerald hover:underline mt-1"
            >
              {dish.restaurant_name}
            </Link>
          )}
          <p className="text-xs text-warmgrey mt-1.5 line-clamp-2 leading-relaxed">{dish.description}</p>
        </div>

        <div className="pt-2 border-t border-beige/70 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-cream border border-beige px-2 py-1">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="p-0.5 text-forest hover:text-emerald"
              aria-label="Decrease quantity"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-bold w-5 text-center">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(20, q + 1))}
              className="p-0.5 text-forest hover:text-emerald"
              aria-label="Increase quantity"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            disabled={!dish.is_available || adding}
            onClick={handleAdd}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-forest hover:bg-emerald disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {adding ? 'Adding...' : 'Add to Cart'}
          </motion.button>
        </div>
      </div>
    </motion.div>
  )
}
