import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { ApiError, cartApi } from '../services/api'
import type { Cart } from '../types'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

const EMPTY_CART: Cart = {
  items: [],
  delivery_fee: 0,
  min_order_amount: 0,
  subtotal: 0,
  tax_amount: 0,
  total_estimate: 0,
  item_count: 0,
}

interface PendingSwitch {
  menuItemId: number
  quantity: number
  message: string
}

interface CartContextValue {
  cart: Cart
  drawerOpen: boolean
  setDrawerOpen: (open: boolean) => void
  pendingSwitch: PendingSwitch | null
  confirmSwitchRestaurant: () => Promise<void>
  cancelSwitchRestaurant: () => void
  refreshCart: () => Promise<void>
  addItem: (menuItemId: number, quantity?: number) => Promise<boolean>
  updateItemQty: (cartItemId: number, quantity: number) => Promise<void>
  removeItem: (cartItemId: number) => Promise<void>
  clearCart: () => Promise<void>
}

const CartContext = createContext<CartContextValue | undefined>(undefined)

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [cart, setCart] = useState<Cart>(EMPTY_CART)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [pendingSwitch, setPendingSwitch] = useState<PendingSwitch | null>(null)

  const refreshCart = useCallback(async () => {
    if (!user || user.role !== 'customer') {
      setCart(EMPTY_CART)
      return
    }
    try {
      const data = await cartApi.get()
      setCart(data)
    } catch {
      setCart(EMPTY_CART)
    }
  }, [user])

  useEffect(() => {
    refreshCart()
  }, [refreshCart])

  const addItem = useCallback(
    async (menuItemId: number, quantity = 1) => {
      if (!user) {
        showToast('Please sign in as a customer to add dishes to your cart.', 'info')
        return false
      }
      if (user.role !== 'customer') {
        showToast('Switch to a customer account to place food orders.', 'info')
        return false
      }
      try {
        const updated = await cartApi.addItem(menuItemId, quantity, false)
        setCart(updated)
        showToast('Added to your cart', 'success')
        return true
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          setPendingSwitch({ menuItemId, quantity, message: err.message })
          return false
        }
        showToast(err instanceof Error ? err.message : 'Unable to add item', 'error')
        return false
      }
    },
    [user, showToast],
  )

  const confirmSwitchRestaurant = useCallback(async () => {
    if (!pendingSwitch) return
    try {
      const updated = await cartApi.addItem(pendingSwitch.menuItemId, pendingSwitch.quantity, true)
      setCart(updated)
      setPendingSwitch(null)
      setDrawerOpen(true)
      showToast('Cart updated with new restaurant selection', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to switch cart', 'error')
      setPendingSwitch(null)
    }
  }, [pendingSwitch, showToast])

  const cancelSwitchRestaurant = useCallback(() => setPendingSwitch(null), [])

  const updateItemQty = useCallback(
    async (cartItemId: number, quantity: number) => {
      try {
        const updated = await cartApi.updateItem(cartItemId, quantity)
        setCart(updated)
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to update quantity', 'error')
      }
    },
    [showToast],
  )

  const removeItem = useCallback(
    async (cartItemId: number) => {
      try {
        const updated = await cartApi.removeItem(cartItemId)
        setCart(updated)
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to remove item', 'error')
      }
    },
    [showToast],
  )

  const clearCart = useCallback(async () => {
    try {
      const updated = await cartApi.clear()
      setCart(updated)
    } catch {
      setCart(EMPTY_CART)
    }
  }, [])

  return (
    <CartContext.Provider
      value={{
        cart,
        drawerOpen,
        setDrawerOpen,
        pendingSwitch,
        confirmSwitchRestaurant,
        cancelSwitchRestaurant,
        refreshCart,
        addItem,
        updateItemQty,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
