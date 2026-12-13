import type {
  Address,
  AppNotification,
  AuthResponse,
  Cart,
  Category,
  Coupon,
  MenuItem,
  Offer,
  Order,
  Restaurant,
  Review,
  User,
} from '../types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1'
const TOKEN_KEY = 'dineflow_auth_token'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '/uploads/seed/hero-mediterranean.jpg'
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  if (API_BASE.startsWith('http')) {
    const origin = API_BASE.replace(/\/api\/v1\/?$/, '')
    return `${origin}${url}`
  }
  return url
}

export class ApiError extends Error {
  status: number
  data: any
  constructor(message: string, status: number, data?: any) {
    super(message)
    this.status = status
    this.data = data
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken()
  const headers = new Headers(options.headers || {})
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    })
  } catch {
    throw new ApiError(
      'Unable to reach the DineFlow backend server. Please ensure the backend is running on http://127.0.0.1:8000.',
      0,
    )
  }

  if (!res.ok) {
    let errData: any = null
    let message = `Request failed (${res.status})`
    try {
      errData = await res.json()
      if (typeof errData?.detail === 'string') {
        message = errData.detail
      } else if (errData?.detail?.message) {
        message = errData.detail.message
      } else if (Array.isArray(errData?.detail)) {
        message = errData.detail.map((d: any) => d.msg).join(', ')
      }
    } catch {
      if (res.status >= 500) {
        message = `Backend service unavailable (${res.status}). Please ensure the DineFlow backend server is running on port 8000.`
      }
    }
    throw new ApiError(message, res.status, errData)
  }

  const contentType = res.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    return (await res.json()) as T
  }
  return (await res.text()) as unknown as T
}

export const authApi = {
  register: (payload: Record<string, any>) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),
  forgotPassword: (email: string) =>
    request<{ message: string; dev_reset_token?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, new_password: string) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, new_password }),
    }),
  me: () => request<User>('/auth/me'),
  updateMe: (payload: Partial<User>) =>
    request<User>('/auth/me', { method: 'PUT', body: JSON.stringify(payload) }),
  listAddresses: () => request<Address[]>('/auth/addresses'),
  createAddress: (payload: Omit<Address, 'id' | 'user_id' | 'created_at'>) =>
    request<Address>('/auth/addresses', { method: 'POST', body: JSON.stringify(payload) }),
  deleteAddress: (id: number) => request<{ message: string }>(`/auth/addresses/${id}`, { method: 'DELETE' }),
}

export const discoveryApi = {
  categories: () => request<Category[]>('/categories'),
  offers: () => request<Offer[]>('/offers'),
  trendingDishes: (params?: { limit?: number; veg_only?: boolean; category_slug?: string }) => {
    const qs = new URLSearchParams()
    if (params?.limit) qs.set('limit', String(params.limit))
    if (params?.veg_only !== undefined) qs.set('veg_only', String(params.veg_only))
    if (params?.category_slug) qs.set('category_slug', params.category_slug)
    const q = qs.toString()
    return request<MenuItem[]>(`/dishes/trending${q ? `?${q}` : ''}`)
  },
  restaurants: (params?: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams()
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v))
      })
    }
    const q = qs.toString()
    return request<Restaurant[]>(`/restaurants${q ? `?${q}` : ''}`)
  },
  restaurantDetail: (slugOrId: string | number) =>
    request<{ restaurant: Restaurant; menu_items: MenuItem[]; reviews: Review[] }>(`/restaurants/${slugOrId}`),
  recentReviews: () => request<Review[]>('/reviews/recent'),
}

export const cartApi = {
  get: () => request<Cart>('/cart'),
  addItem: (menu_item_id: number, quantity = 1, replace_cart = false, special_instructions?: string) =>
    request<Cart>('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ menu_item_id, quantity, replace_cart, special_instructions }),
    }),
  updateItem: (itemId: number, quantity: number) =>
    request<Cart>(`/cart/items/${itemId}`, { method: 'PATCH', body: JSON.stringify({ quantity }) }),
  removeItem: (itemId: number) => request<Cart>(`/cart/items/${itemId}`, { method: 'DELETE' }),
  clear: () => request<Cart>('/cart', { method: 'DELETE' }),
  validateCoupon: (code: string, subtotal: number) =>
    request<{ valid: boolean; code: string; title: string; discount_amount: number; message: string }>(
      '/cart/validate-coupon',
      { method: 'POST', body: JSON.stringify({ code, subtotal }) },
    ),
}

export const ordersApi = {
  paymentMethods: () =>
    request<{ live_configured: boolean; active_provider: string; supported_methods: any[] }>('/orders/payment-methods'),
  checkout: (payload: Record<string, any>) =>
    request<Order>('/orders/checkout', { method: 'POST', body: JSON.stringify(payload) }),
  listMyOrders: () => request<Order[]>('/orders'),
  getOrder: (id: number) => request<Order>(`/orders/${id}`),
  cancelOrder: (id: number, reason = 'Cancelled by customer') =>
    request<Order>(`/orders/${id}/cancel?reason=${encodeURIComponent(reason)}`, { method: 'POST' }),
  reorder: (id: number) => request<{ message: string }>(`/orders/${id}/reorder`, { method: 'POST' }),
}

export const reviewsApi = {
  submit: (payload: { order_id: number; food_rating: number; restaurant_rating: number; comment: string }) =>
    request<Review>('/reviews', { method: 'POST', body: JSON.stringify(payload) }),
}

export const notificationsApi = {
  list: () => request<AppNotification[]>('/notifications'),
  markRead: (id: number) => request<{ message: string }>(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => request<{ message: string }>('/notifications/read-all', { method: 'POST' }),
}

export const uploadsApi = {
  uploadImage: (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return request<{ url: string; filename: string }>('/uploads/image', { method: 'POST', body: fd })
  },
}

export const ownerApi = {
  getRestaurant: () => request<Restaurant>('/owner/restaurant'),
  updateRestaurant: (payload: Partial<Restaurant>) =>
    request<Restaurant>('/owner/restaurant', { method: 'PUT', body: JSON.stringify(payload) }),
  listMenu: () => request<MenuItem[]>('/owner/menu'),
  createMenuItem: (payload: Record<string, any>) =>
    request<MenuItem>('/owner/menu', { method: 'POST', body: JSON.stringify(payload) }),
  updateMenuItem: (id: number, payload: Record<string, any>) =>
    request<MenuItem>(`/owner/menu/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMenuItem: (id: number) => request<{ message: string }>(`/owner/menu/${id}`, { method: 'DELETE' }),
  listOrders: (status?: string) =>
    request<Order[]>(`/owner/orders${status && status !== 'all' ? `?status=${status}` : ''}`),
  updateOrderStatus: (id: number, status: string, reason?: string) =>
    request<Order>(`/owner/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status, reason }) }),
  analytics: (days = 14) => request<any>(`/owner/analytics?days=${days}`),
}

export const deliveryApi = {
  getProfile: () => request<any>('/delivery/profile'),
  updateProfile: (payload: Record<string, any>) =>
    request<any>('/delivery/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  listOrders: () => request<Order[]>('/delivery/orders'),
  claimOrder: (id: number) => request<Order>(`/delivery/orders/${id}/claim`, { method: 'POST' }),
  pickupOrder: (id: number) => request<Order>(`/delivery/orders/${id}/pickup`, { method: 'POST' }),
  deliverOrder: (id: number) => request<Order>(`/delivery/orders/${id}/deliver`, { method: 'POST' }),
}

export const adminApi = {
  overview: (days = 14) => request<any>(`/admin/overview?days=${days}`),
  exportOrdersCsvUrl: () => `${API_BASE}/admin/reports/orders.csv`,
  listUsers: (search?: string, role?: string) => {
    const qs = new URLSearchParams()
    if (search) qs.set('search', search)
    if (role && role !== 'all') qs.set('role', role)
    const q = qs.toString()
    return request<User[]>(`/admin/users${q ? `?${q}` : ''}`)
  },
  updateUser: (id: number, payload: { role?: string; is_active?: boolean }) =>
    request<User>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  listRestaurants: (status?: string) =>
    request<Restaurant[]>(`/admin/restaurants${status && status !== 'all' ? `?status=${status}` : ''}`),
  updateRestaurantStatus: (id: number, status: string, reason?: string) =>
    request<Restaurant>(`/admin/restaurants/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    }),
  listOrders: (status?: string, search?: string) => {
    const qs = new URLSearchParams()
    if (status && status !== 'all') qs.set('status', status)
    if (search) qs.set('search', search)
    const q = qs.toString()
    return request<Order[]>(`/admin/orders${q ? `?${q}` : ''}`)
  },
  refundOrder: (id: number, reason = 'Refund approved by admin') =>
    request<Order>(`/admin/orders/${id}/refund?reason=${encodeURIComponent(reason)}`, { method: 'POST' }),
  createCategory: (payload: { name: string; icon?: string; sort_order?: number }) =>
    request<Category>('/admin/categories', { method: 'POST', body: JSON.stringify(payload) }),
  deleteCategory: (id: number) => request<{ message: string }>(`/admin/categories/${id}`, { method: 'DELETE' }),
  listCoupons: () => request<Coupon[]>('/admin/coupons'),
  createCoupon: (payload: Record<string, any>) =>
    request<Coupon>('/admin/coupons', { method: 'POST', body: JSON.stringify(payload) }),
  deleteCoupon: (id: number) => request<{ message: string }>(`/admin/coupons/${id}`, { method: 'DELETE' }),
  createOffer: (payload: Record<string, any>) =>
    request<Offer>('/admin/offers', { method: 'POST', body: JSON.stringify(payload) }),
  listReviews: () => request<Review[]>('/admin/reviews'),
  toggleReview: (id: number, is_visible: boolean) =>
    request<{ message: string }>(`/admin/reviews/${id}/visibility?is_visible=${is_visible}`, { method: 'PATCH' }),
  listSettings: () => request<any[]>('/admin/settings'),
  upsertSetting: (payload: { key: string; value: string; description?: string }) =>
    request<any>('/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }),
}
