from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator


RoleType = Literal["customer", "owner", "delivery", "admin"]
OrderStatusType = Literal[
    "placed",
    "accepted",
    "preparing",
    "ready_for_pickup",
    "out_for_delivery",
    "delivered",
    "cancelled",
]
PaymentMethodType = Literal["cod", "online_test", "stripe", "razorpay"]


# --- Auth & User Schemas ---
class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=30)
    password: str = Field(min_length=6, max_length=128)
    role: Literal["customer", "owner", "delivery"] = "customer"
    restaurant_name: Optional[str] = Field(default=None, max_length=140)
    cuisine_type: Optional[str] = Field(default=None, max_length=100)
    restaurant_address: Optional[str] = Field(default=None, max_length=255)
    vehicle_type: Optional[str] = Field(default="Scooter", max_length=40)
    vehicle_number: Optional[str] = Field(default="DF-01-402", max_length=40)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=6)
    new_password: str = Field(min_length=6, max_length=128)


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    default_location: Optional[str] = Field(default=None, max_length=120)
    dietary_preference: Optional[Literal["all", "veg", "non_veg"]] = None


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone: Optional[str]
    role: str
    is_active: bool
    avatar_url: Optional[str] = None
    default_location: Optional[str] = "Downtown"
    dietary_preference: Optional[str] = "all"
    loyalty_points: Optional[int] = 0
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Address Schemas ---
class AddressCreate(BaseModel):
    label: str = Field(default="Home", min_length=1, max_length=40)
    street: str = Field(min_length=3, max_length=255)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    postal_code: str = Field(min_length=3, max_length=20)
    landmark: Optional[str] = Field(default=None, max_length=160)
    is_default: bool = False


class AddressOut(AddressCreate):
    id: int
    user_id: int
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Category & Menu Schemas ---
class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    icon: str = Field(default="Utensils", max_length=40)
    image_url: Optional[str] = None
    sort_order: int = 0
    is_active: bool = True


class CategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    icon: str
    image_url: Optional[str]
    sort_order: int
    is_active: bool

    model_config = {"from_attributes": True}


class MenuItemCreate(BaseModel):
    name: str = Field(min_length=2, max_length=140)
    description: str = Field(default="", max_length=1000)
    price: float = Field(gt=0, le=5000)
    category_id: Optional[int] = None
    image_url: Optional[str] = None
    is_veg: bool = True
    is_available: bool = True
    is_popular: bool = False
    is_recommended: bool = False
    prep_mins: int = Field(default=15, ge=1, le=180)


class MenuItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=140)
    description: Optional[str] = Field(default=None, max_length=1000)
    price: Optional[float] = Field(default=None, gt=0, le=5000)
    category_id: Optional[int] = None
    image_url: Optional[str] = None
    is_veg: Optional[bool] = None
    is_available: Optional[bool] = None
    is_popular: Optional[bool] = None
    is_recommended: Optional[bool] = None
    prep_mins: Optional[int] = Field(default=None, ge=1, le=180)


class MenuItemOut(BaseModel):
    id: int
    restaurant_id: int
    category_id: Optional[int]
    category_name: Optional[str] = None
    restaurant_name: Optional[str] = None
    name: str
    description: str
    price: float
    image_url: Optional[str]
    is_veg: bool
    is_available: bool
    is_popular: bool
    is_recommended: bool
    prep_mins: int
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Restaurant Schemas ---
class RestaurantUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=140)
    description: Optional[str] = Field(default=None, max_length=2000)
    cuisine_type: Optional[str] = Field(default=None, max_length=100)
    address: Optional[str] = Field(default=None, max_length=255)
    city: Optional[str] = Field(default=None, max_length=100)
    phone: Optional[str] = Field(default=None, max_length=30)
    logo_url: Optional[str] = None
    cover_url: Optional[str] = None
    is_open: Optional[bool] = None
    delivery_fee: Optional[float] = Field(default=None, ge=0, le=50)
    min_order_amount: Optional[float] = Field(default=None, ge=0, le=500)
    avg_prep_mins: Optional[int] = Field(default=None, ge=5, le=180)
    price_tier: Optional[Literal["$", "$$", "$$$"]] = None
    operating_hours: Optional[str] = None


class RestaurantOut(BaseModel):
    id: int
    owner_id: int
    name: str
    slug: str
    description: str
    cuisine_type: str
    address: str
    city: str
    phone: str
    logo_url: Optional[str]
    cover_url: Optional[str]
    status: str
    is_open: bool
    delivery_fee: float
    min_order_amount: float
    avg_prep_mins: int
    rating_avg: float
    rating_count: int
    price_tier: str
    operating_hours: str
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Cart Schemas ---
class CartItemAdd(BaseModel):
    menu_item_id: int
    quantity: int = Field(default=1, ge=1, le=50)
    special_instructions: Optional[str] = Field(default=None, max_length=255)
    replace_cart: bool = False


class CartItemUpdate(BaseModel):
    quantity: int = Field(ge=0, le=50)


class CartItemOut(BaseModel):
    id: int
    menu_item_id: int
    name: str
    price: float
    image_url: Optional[str]
    is_veg: bool
    is_available: bool
    quantity: int
    line_total: float
    special_instructions: Optional[str] = None


class CartOut(BaseModel):
    id: Optional[int] = None
    restaurant_id: Optional[int] = None
    restaurant_name: Optional[str] = None
    delivery_fee: float = 0.0
    min_order_amount: float = 0.0
    items: List[CartItemOut] = []
    subtotal: float = 0.0
    tax_amount: float = 0.0
    total_estimate: float = 0.0
    item_count: int = 0


# --- Coupon & Offer Schemas ---
class CouponCreate(BaseModel):
    code: str = Field(min_length=3, max_length=40)
    title: str = Field(min_length=2, max_length=120)
    description: str = ""
    discount_type: Literal["percent", "flat"] = "percent"
    discount_value: float = Field(gt=0)
    min_order_amount: float = Field(default=0.0, ge=0)
    max_discount: Optional[float] = Field(default=None, ge=0)
    usage_limit: Optional[int] = Field(default=None, ge=1)
    is_active: bool = True

    @field_validator("code")
    @classmethod
    def uppercase_code(cls, v: str) -> str:
        return v.strip().upper()


class CouponOut(BaseModel):
    id: int
    code: str
    title: str
    description: str
    discount_type: str
    discount_value: float
    min_order_amount: float
    max_discount: Optional[float]
    usage_limit: Optional[int]
    used_count: int
    is_active: bool

    model_config = {"from_attributes": True}


class CouponValidateRequest(BaseModel):
    code: str
    subtotal: float = Field(ge=0)


class OfferCreate(BaseModel):
    title: str = Field(min_length=2, max_length=140)
    subtitle: str = Field(min_length=2, max_length=255)
    badge_text: str = Field(default="SPECIAL OFFER", max_length=40)
    coupon_code: Optional[str] = None
    restaurant_id: Optional[int] = None
    image_url: Optional[str] = None
    is_active: bool = True


class OfferOut(OfferCreate):
    id: int
    model_config = {"from_attributes": True}


# --- Order & Checkout Schemas ---
class CheckoutRequest(BaseModel):
    address_id: Optional[int] = None
    new_address: Optional[AddressCreate] = None
    payment_method: PaymentMethodType = "cod"
    coupon_code: Optional[str] = None
    special_instructions: Optional[str] = Field(default=None, max_length=300)
    simulate_payment_failure: bool = False


class OrderStatusUpdate(BaseModel):
    status: OrderStatusType
    reason: Optional[str] = Field(default=None, max_length=255)
    delivery_partner_id: Optional[int] = None


class OrderItemOut(BaseModel):
    id: int
    menu_item_id: Optional[int]
    item_name_snapshot: str
    item_price_snapshot: float
    is_veg_snapshot: bool
    quantity: int
    line_total: float

    model_config = {"from_attributes": True}


class PaymentOut(BaseModel):
    id: int
    order_id: int
    provider: str
    amount: float
    currency: str
    status: str
    transaction_ref: str
    failure_reason: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class OrderOut(BaseModel):
    id: int
    order_number: str
    customer_id: int
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    restaurant_id: int
    restaurant_name: Optional[str] = None
    restaurant_address: Optional[str] = None
    delivery_partner_id: Optional[int] = None
    delivery_partner_name: Optional[str] = None
    address_snapshot: Dict[str, Any]
    status: str
    cancellation_reason: Optional[str]
    cancelled_by: Optional[str]
    subtotal: float
    delivery_fee: float
    tax_amount: float
    discount_amount: float
    total_amount: float
    coupon_code: Optional[str]
    special_instructions: Optional[str]
    payment_method: str
    payment_status: str
    placed_at: datetime
    accepted_at: Optional[datetime]
    preparing_at: Optional[datetime]
    ready_at: Optional[datetime]
    picked_up_at: Optional[datetime]
    delivered_at: Optional[datetime]
    cancelled_at: Optional[datetime]
    items: List[OrderItemOut] = []
    payments: List[PaymentOut] = []
    has_review: bool = False


# --- Review & Notification Schemas ---
class ReviewCreate(BaseModel):
    order_id: int
    food_rating: int = Field(ge=1, le=5)
    restaurant_rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3, max_length=1000)


class ReviewOut(BaseModel):
    id: int
    order_id: int
    customer_id: int
    customer_name: str
    restaurant_id: int
    restaurant_name: Optional[str] = None
    food_rating: int
    restaurant_rating: int
    comment: str
    is_visible: bool
    created_at: datetime


class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    type: str
    reference_id: Optional[str]
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Admin & Delivery Schemas ---
class AdminUserUpdate(BaseModel):
    role: Optional[RoleType] = None
    is_active: Optional[bool] = None


class AdminRestaurantStatusUpdate(BaseModel):
    status: Literal["pending", "approved", "rejected", "suspended"]
    reason: Optional[str] = None


class PlatformSettingUpdate(BaseModel):
    key: str
    value: str
    description: Optional[str] = None


class DeliveryProfileUpdate(BaseModel):
    vehicle_type: Optional[str] = Field(default=None, max_length=40)
    vehicle_number: Optional[str] = Field(default=None, max_length=40)
    zone: Optional[str] = Field(default=None, max_length=80)
    is_available: Optional[bool] = None
