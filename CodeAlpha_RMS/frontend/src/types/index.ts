export type UserRole = 'customer' | 'owner' | 'delivery' | 'admin'

export interface User {
  id: number
  full_name: string
  email: string
  phone?: string | null
  role: UserRole
  is_active: boolean
  avatar_url?: string | null
  default_location?: string
  dietary_preference?: 'all' | 'veg' | 'non_veg'
  loyalty_points?: number
  created_at: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user: User
}

export interface Address {
  id: number
  user_id: number
  label: string
  street: string
  city: string
  state: string
  postal_code: string
  landmark?: string | null
  is_default: boolean
  created_at: string
}

export interface Category {
  id: number
  name: string
  slug: string
  icon: string
  image_url?: string | null
  sort_order: number
  is_active: boolean
}

export interface Offer {
  id: number
  title: string
  subtitle: string
  badge_text: string
  coupon_code?: string | null
  restaurant_id?: number | null
  image_url?: string | null
  is_active: boolean
}

export interface Restaurant {
  id: number
  owner_id: number
  name: string
  slug: string
  description: string
  cuisine_type: string
  address: string
  city: string
  phone: string
  logo_url?: string | null
  cover_url?: string | null
  status: 'pending' | 'approved' | 'rejected' | 'suspended'
  is_open: boolean
  delivery_fee: number
  min_order_amount: number
  avg_prep_mins: number
  rating_avg: number
  rating_count: number
  price_tier: '$' | '$$' | '$$$'
  operating_hours: string
  created_at: string
}

export interface MenuItem {
  id: number
  restaurant_id: number
  category_id?: number | null
  category_name?: string | null
  restaurant_name?: string | null
  name: string
  description: string
  price: number
  image_url?: string | null
  is_veg: boolean
  is_available: boolean
  is_popular: boolean
  is_recommended: boolean
  prep_mins: number
  created_at: string
}

export interface CartItem {
  id: number
  menu_item_id: number
  name: string
  price: number
  image_url?: string | null
  is_veg: boolean
  is_available: boolean
  quantity: number
  line_total: number
  special_instructions?: string | null
}

export interface Cart {
  id?: number | null
  restaurant_id?: number | null
  restaurant_name?: string | null
  delivery_fee: number
  min_order_amount: number
  items: CartItem[]
  subtotal: number
  tax_amount: number
  total_estimate: number
  item_count: number
}

export interface OrderItem {
  id: number
  menu_item_id?: number | null
  item_name_snapshot: string
  item_price_snapshot: number
  is_veg_snapshot: boolean
  quantity: number
  line_total: number
}

export interface PaymentRecord {
  id: number
  order_id: number
  provider: string
  amount: number
  currency: string
  status: 'pending' | 'succeeded' | 'failed' | 'refunded'
  transaction_ref: string
  failure_reason?: string | null
  created_at: string
}

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'

export interface Order {
  id: number
  order_number: string
  customer_id: number
  customer_name?: string | null
  customer_phone?: string | null
  restaurant_id: number
  restaurant_name?: string | null
  restaurant_address?: string | null
  delivery_partner_id?: number | null
  delivery_partner_name?: string | null
  address_snapshot: Record<string, string>
  status: OrderStatus
  cancellation_reason?: string | null
  cancelled_by?: string | null
  subtotal: number
  delivery_fee: number
  tax_amount: number
  discount_amount: number
  total_amount: number
  coupon_code?: string | null
  special_instructions?: string | null
  payment_method: string
  payment_status: string
  placed_at: string
  accepted_at?: string | null
  preparing_at?: string | null
  ready_at?: string | null
  picked_up_at?: string | null
  delivered_at?: string | null
  cancelled_at?: string | null
  items: OrderItem[]
  payments: PaymentRecord[]
  has_review: boolean
}

export interface Review {
  id: number
  order_id: number
  customer_id: number
  customer_name: string
  restaurant_id: number
  restaurant_name?: string | null
  food_rating: number
  restaurant_rating: number
  comment: string
  is_visible: boolean
  created_at: string
}

export interface AppNotification {
  id: number
  title: string
  message: string
  type: string
  reference_id?: string | null
  is_read: boolean
  created_at: string
}

export interface Coupon {
  id: number
  code: string
  title: string
  description: string
  discount_type: 'percent' | 'flat'
  discount_value: number
  min_order_amount: number
  max_discount?: number | null
  usage_limit?: number | null
  used_count: number
  is_active: boolean
}
