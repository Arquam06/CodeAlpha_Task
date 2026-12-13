import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

export function PageShell({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.main>
  )
}

export function AnimatedCounter({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
}: {
  value: number
  prefix?: string
  suffix?: string
  decimals?: number
}) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const duration = 650
    const from = 0
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(from + (value - from) * eased)
      if (progress < 1) {
        raf = requestAnimationFrame(tick)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])

  return (
    <span>
      {prefix}
      {display.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  )
}

export function VegIndicator({ isVeg }: { isVeg: boolean }) {
  return (
    <span
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      className={`inline-flex items-center justify-center w-4 h-4 rounded-[4px] border shrink-0 ${
        isVeg ? 'border-emerald bg-sage/40' : 'border-mutedorange bg-orange-50'
      }`}
    >
      <span className={`w-2 h-2 rounded-full ${isVeg ? 'bg-emerald' : 'bg-mutedorange'}`} />
    </span>
  )
}

export function SkeletonCard() {
  return (
    <div className="rounded-3xl bg-white border border-beige overflow-hidden animate-pulse">
      <div className="h-44 bg-beige/70" />
      <div className="p-5 space-y-3">
        <div className="h-5 w-2/3 bg-beige rounded-lg" />
        <div className="h-3.5 w-1/2 bg-beige/70 rounded-lg" />
        <div className="flex justify-between pt-2">
          <div className="h-4 w-16 bg-beige rounded-lg" />
          <div className="h-4 w-20 bg-beige rounded-lg" />
        </div>
      </div>
    </div>
  )
}
