import React from 'react'

interface BrandLogoProps {
  variant?: 'dark' | 'light'
  size?: 'sm' | 'md' | 'lg'
  showTagline?: boolean
}

export function BrandLogo({ variant = 'dark', size = 'md', showTagline = false }: BrandLogoProps) {
  const iconDim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9'
  const textClass =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl'
  const titleColor = variant === 'light' ? 'text-white' : 'text-forest'
  const subColor = variant === 'light' ? 'text-sage/80' : 'text-warmgrey'

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconDim} rounded-xl bg-gradient-to-br from-forest to-emerald flex items-center justify-center shadow-soft shrink-0`}
      >
        <svg viewBox="0 0 36 36" fill="none" className="w-5 h-5" aria-hidden="true">
          <path
            d="M8 22C8 15.9249 12.9249 11 19 11C25.0751 11 30 15.9249 30 22H8Z"
            fill="#FFF9F0"
          />
          <circle cx="19" cy="8.5" r="2.2" fill="#E99B59" />
          <path
            d="M6 25.5H30"
            stroke="#DDEBE2"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M14.5 17.5C15.8 15.5 18.2 14.8 20.5 15.4"
            stroke="#23856D"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`${textClass} font-extrabold tracking-tight ${titleColor}`}>
          Dine<span className="text-emerald">Flow</span>
        </span>
        {showTagline && (
          <span className={`text-[11px] font-medium tracking-wide mt-0.5 ${subColor}`}>
            Good Food. Smooth Experience.
          </span>
        )}
      </div>
    </div>
  )
}
