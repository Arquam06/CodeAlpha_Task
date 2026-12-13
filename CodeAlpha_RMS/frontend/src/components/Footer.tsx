import React from 'react'
import { Link } from 'react-router-dom'
import { BrandLogo } from './BrandLogo'

export function Footer() {
  return (
    <footer className="bg-forest text-cream mt-20 border-t border-emerald/25 py-[30px]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 pb-6">
          <Link to="/" className="focus:outline-none">
            <BrandLogo variant="light" size="md" />
          </Link>

          <div className="flex flex-col items-start sm:items-end gap-[5px]">
            <span className="text-sage/75 text-[9px] tracking-[2px] uppercase">
              DESIGNED &amp; DEVELOPED BY
            </span>
            <div className="text-white text-[15px] tracking-[1px]">
              Made with <strong className="text-mutedorange text-[19px] font-bold">MAK.</strong>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-[15px] border-t border-white/15 pt-[18px]">
          <p className="text-sage/75 text-[11px] m-0">Built for transparent community impact.</p>
          <p className="text-sage/75 text-[11px] m-0">
            Independent student project &middot; Not an official university website.
          </p>
        </div>
      </div>
    </footer>
  )
}
