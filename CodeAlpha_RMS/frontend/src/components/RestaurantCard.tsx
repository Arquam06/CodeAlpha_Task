import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Clock, MapPin, Star } from 'lucide-react'
import { resolveMediaUrl } from '../services/api'
import type { Restaurant } from '../types'

export function RestaurantCard({ restaurant }: { restaurant: Restaurant }) {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className="group rounded-3xl bg-white border border-beige overflow-hidden shadow-card hover:shadow-elevated transition-shadow flex flex-col"
    >
      <Link to={`/restaurants/${restaurant.slug}`} className="block relative h-48 overflow-hidden bg-beige">
        <img
          src={resolveMediaUrl(restaurant.cover_url)}
          alt={restaurant.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal/55 via-transparent to-transparent" />
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide backdrop-blur-md ${
              restaurant.is_open ? 'bg-forest/90 text-white' : 'bg-charcoal/85 text-cream'
            }`}
          >
            {restaurant.is_open ? 'OPEN NOW' : 'CLOSED'}
          </span>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/90 text-forest">
            {restaurant.price_tier}
          </span>
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img
              src={resolveMediaUrl(restaurant.logo_url)}
              alt={`${restaurant.name} logo`}
              className="w-11 h-11 rounded-2xl object-cover border-2 border-white shadow-md bg-white"
            />
            <div className="text-white">
              <h3 className="font-bold text-base leading-tight drop-shadow-xs">{restaurant.name}</h3>
              <p className="text-xs text-cream/90 line-clamp-1">{restaurant.cuisine_type}</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-forest text-xs font-extrabold shadow-xs shrink-0">
            <Star className="w-3.5 h-3.5 fill-mutedorange text-mutedorange" />
            {restaurant.rating_avg.toFixed(1)}
          </span>
        </div>
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <p className="text-xs text-warmgrey line-clamp-2 leading-relaxed">{restaurant.description}</p>
        <div className="pt-2 border-t border-beige/80 flex items-center justify-between text-xs font-semibold text-charcoal">
          <span className="inline-flex items-center gap-1 text-emerald">
            <Clock className="w-3.5 h-3.5" />
            {restaurant.avg_prep_mins}–{restaurant.avg_prep_mins + 10} min
          </span>
          <span className="inline-flex items-center gap-1 text-warmgrey">
            <MapPin className="w-3.5 h-3.5" />
            {restaurant.city}
          </span>
          <span className="text-forest">
            {restaurant.delivery_fee === 0 ? 'Free delivery' : `$${restaurant.delivery_fee.toFixed(2)} delivery`}
          </span>
        </div>
      </div>
    </motion.div>
  )
}
