import React from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { resolveMediaUrl } from '../services/api'
import { VegIndicator } from './MotionPrimitives'

export function CartDrawer() {
  const {
    cart,
    drawerOpen,
    setDrawerOpen,
    updateItemQty,
    removeItem,
    clearCart,
    pendingSwitch,
    confirmSwitchRestaurant,
    cancelSwitchRestaurant,
  } = useCart()
  const navigate = useNavigate()

  return (
    <>
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-charcoal/40 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative w-full max-w-md bg-cream h-full shadow-elevated flex flex-col z-10"
            >
              <div className="px-6 py-4 bg-white border-b border-beige flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-sage flex items-center justify-center text-forest">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-base text-forest">Your Order Bag</h2>
                    {cart.restaurant_name && (
                      <p className="text-xs text-warmgrey">From {cart.restaurant_name}</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 rounded-full hover:bg-beige/70 text-charcoal transition-colors"
                  aria-label="Close cart"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {cart.items.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
                    <div className="w-16 h-16 rounded-2xl bg-sage/60 flex items-center justify-center text-emerald mb-4">
                      <ShoppingBag className="w-8 h-8" />
                    </div>
                    <h3 className="font-bold text-lg text-forest">Your cart is empty</h3>
                    <p className="text-sm text-warmgrey mt-1 max-w-xs">
                      Explore curated restaurants and add your favorite dishes to start an order.
                    </p>
                    <button
                      onClick={() => {
                        setDrawerOpen(false)
                        navigate('/restaurants')
                      }}
                      className="mt-5 px-5 py-2.5 rounded-full bg-forest text-white text-sm font-semibold hover:bg-emerald transition-colors"
                    >
                      Browse Restaurants
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-end">
                      <button
                        onClick={clearCart}
                        className="text-xs font-semibold text-warmgrey hover:text-red-600 transition-colors"
                      >
                        Clear bag
                      </button>
                    </div>
                    {cart.items.map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        className="bg-white rounded-2xl p-3.5 border border-beige flex items-center gap-3 shadow-card"
                      >
                        <img
                          src={resolveMediaUrl(item.image_url)}
                          alt={item.name}
                          className="w-16 h-16 rounded-xl object-cover shrink-0 bg-beige"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <VegIndicator isVeg={item.is_veg} />
                            <h4 className="font-semibold text-sm text-charcoal truncate">{item.name}</h4>
                          </div>
                          <p className="text-xs text-warmgrey mt-0.5">${item.price.toFixed(2)} each</p>
                          <div className="flex items-center justify-between mt-2">
                            <div className="inline-flex items-center gap-2 bg-cream rounded-full border border-beige px-2 py-0.5">
                              <button
                                onClick={() => updateItemQty(item.id, item.quantity - 1)}
                                className="p-1 text-forest hover:text-emerald"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-xs font-bold min-w-[16px] text-center">{item.quantity}</span>
                              <button
                                onClick={() => updateItemQty(item.id, item.quantity + 1)}
                                className="p-1 text-forest hover:text-emerald"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-forest">
                                ${item.line_total.toFixed(2)}
                              </span>
                              <button
                                onClick={() => removeItem(item.id)}
                                className="text-warmgrey hover:text-red-600 p-1"
                                aria-label="Remove item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </>
                )}
              </div>

              {cart.items.length > 0 && (
                <div className="bg-white border-t border-beige p-5 space-y-3">
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between text-warmgrey">
                      <span>Subtotal</span>
                      <span className="font-medium text-charcoal">${cart.subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-warmgrey">
                      <span>Delivery Fee</span>
                      <span className="font-medium text-charcoal">${cart.delivery_fee.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-warmgrey">
                      <span>Estimated Tax (5%)</span>
                      <span className="font-medium text-charcoal">${cart.tax_amount.toFixed(2)}</span>
                    </div>
                    <div className="pt-2 border-t border-beige flex justify-between font-bold text-base text-forest">
                      <span>Total</span>
                      <span>${cart.total_estimate.toFixed(2)}</span>
                    </div>
                  </div>
                  {cart.subtotal < cart.min_order_amount && (
                    <p className="text-xs text-mutedorange font-medium">
                      Add ${(cart.min_order_amount - cart.subtotal).toFixed(2)} more to meet the $
                      {cart.min_order_amount.toFixed(2)} minimum order.
                    </p>
                  )}
                  <button
                    disabled={cart.subtotal < cart.min_order_amount}
                    onClick={() => {
                      setDrawerOpen(false)
                      navigate('/checkout')
                    }}
                    className="w-full py-3.5 rounded-full bg-forest hover:bg-emerald disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-soft"
                  >
                    Proceed to Checkout <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Restaurant Conflict Modal */}
      <AnimatePresence>
        {pendingSwitch && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-charcoal/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-md w-full p-6 border border-beige shadow-elevated"
            >
              <h3 className="text-lg font-bold text-forest">Replace items in cart?</h3>
              <p className="text-sm text-warmgrey mt-2 leading-relaxed">{pendingSwitch.message}</p>
              <div className="flex items-center justify-end gap-3 mt-6">
                <button
                  onClick={cancelSwitchRestaurant}
                  className="px-4 py-2 rounded-full border border-beige text-sm font-semibold text-charcoal hover:bg-cream"
                >
                  Keep Existing
                </button>
                <button
                  onClick={confirmSwitchRestaurant}
                  className="px-5 py-2 rounded-full bg-forest hover:bg-emerald text-white text-sm font-semibold"
                >
                  Clear & Add Dish
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
