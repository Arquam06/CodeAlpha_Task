# DineFlow REST API Overview

Base URL: `http://localhost:8000/api/v1`

Interactive OpenAPI/Swagger UI is automatically served at `http://localhost:8000/docs`.

## Authentication & Profile (`/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register as `customer`, `owner` (creates pending restaurant), or `delivery` |
| POST | `/auth/login` | Public | Authenticate with email & password, returns JWT bearer token |
| POST | `/auth/logout` | Authenticated | Sign out acknowledgement |
| POST | `/auth/forgot-password` | Public | Generate 30-minute reset token |
| POST | `/auth/reset-password` | Public | Reset password using valid reset token |
| GET | `/auth/me` | Authenticated | Fetch current user profile & preferences |
| PUT | `/auth/me` | Authenticated | Update name, phone, location, dietary preference |
| GET/POST/DELETE | `/auth/addresses` | Authenticated | Manage saved delivery addresses |

## Public Discovery (`/restaurants`, `/categories`, `/dishes`, `/offers`)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Service & payment configuration health check |
| GET | `/categories` | List active food categories |
| GET | `/offers` | List active promotional banners & coupon perks |
| GET | `/dishes/trending` | Filterable trending dishes (`limit`, `veg_only`, `category_slug`) |
| GET | `/restaurants` | Filter by `search`, `city`, `cuisine`, `dietary`, `price_tier`, `min_rating`, `open_only`, `sort_by` |
| GET | `/restaurants/{slug_or_id}` | Restaurant details, full menu, and visible verified reviews |

## Shopping Cart & Coupons (`/cart`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/cart` | Authenticated | Fetch current persisted cart & price estimates |
| POST | `/cart/items` | Authenticated | Add dish (returns HTTP `409` if switching restaurants unless `replace_cart=true`) |
| PATCH | `/cart/items/{item_id}` | Authenticated | Update quantity (`0` removes item) |
| DELETE | `/cart/items/{item_id}` | Authenticated | Remove specific cart item |
| DELETE | `/cart` | Authenticated | Clear cart |
| POST | `/cart/validate-coupon` | Authenticated | Validate promo code against subtotal |

## Orders, Checkout & Payments (`/orders`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/orders/payment-methods` | Public | Returns supported methods & whether live gateway credentials exist |
| POST | `/orders/checkout` | Customer | Validates cart, address, coupon, creates order & payment record |
| GET | `/orders` | Customer | List customer order history & payment records |
| GET | `/orders/{id}` | Authorized Party | Detailed order status, timeline timestamps, items & payments |
| POST | `/orders/{id}/cancel` | Customer/Owner/Admin | Cancel permitted orders & process refund status |
| POST | `/orders/{id}/reorder` | Customer | Reload available items from past order into cart |

## Restaurant Owner Portal (`/owner`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET/PUT | `/owner/restaurant` | Owner | View/update restaurant profile, operating hours, open/closed status |
| GET/POST/PUT/DELETE | `/owner/menu` | Owner | Full menu item CRUD |
| GET | `/owner/orders` | Owner | List restaurant orders filtered by status |
| PATCH | `/owner/orders/{id}/status` | Owner | Transition `accepted`, `preparing`, `ready_for_pickup`, `cancelled` |
| GET | `/owner/analytics` | Owner | Real KPI metrics, daily revenue series, and top dishes |

## Delivery Partner Hub (`/delivery`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET/PUT | `/delivery/profile` | Delivery | Profile, vehicle info, online/offline toggle, delivery stats |
| GET | `/delivery/orders` | Delivery | Assigned & claimable `ready_for_pickup` orders |
| POST | `/delivery/orders/{id}/claim` | Delivery | Claim unassigned ready order |
| POST | `/delivery/orders/{id}/pickup` | Delivery | Transition order to `out_for_delivery` |
| POST | `/delivery/orders/{id}/deliver` | Delivery | Mark `delivered` & settle COD payment status |

## Super Admin Console (`/admin`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/admin/overview` | Admin | Platform KPIs, daily analytics, restaurant performance, activity logs |
| GET | `/admin/reports/orders.csv` | Admin | Downloadable CSV report of all platform orders |
| GET/PATCH | `/admin/users` | Admin | Search, filter, change roles, activate/suspend accounts |
| GET/PATCH | `/admin/restaurants` | Admin | Approve, reject, or suspend restaurants |
| GET/POST | `/admin/orders` | Admin | Inspect orders & process refunds |
| POST/DELETE | `/admin/categories`, `/admin/coupons` | Admin | Manage platform categories and promo coupons |
| GET/PATCH | `/admin/reviews` | Admin | Moderate review visibility |
| GET/PUT | `/admin/settings` | Admin | Manage platform settings |
