import csv
import io
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.session import get_db
from app.models.models import (
    ActivityLog,
    Category,
    Coupon,
    DeliveryPartner,
    Offer,
    Order,
    OrderItem,
    PlatformSetting,
    Restaurant,
    Review,
    User,
)
from app.routers.orders import serialize_order
from app.schemas.schemas import (
    AdminRestaurantStatusUpdate,
    AdminUserUpdate,
    CategoryCreate,
    CategoryOut,
    CouponCreate,
    CouponOut,
    OfferCreate,
    OfferOut,
    OrderOut,
    PlatformSettingUpdate,
    RestaurantOut,
    ReviewOut,
    UserOut,
)
from app.services.notifications import create_notification, log_activity
from app.services.payments import mark_order_refunded

router = APIRouter(prefix="/admin", tags=["Super Admin"])


@router.get("/overview")
def admin_overview(
    days: int = Query(default=14, ge=1, le=90),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    total_customers = db.query(User).filter(User.role == "customer").count()
    total_restaurants = db.query(Restaurant).count()
    pending_approvals = db.query(Restaurant).filter(Restaurant.status == "pending").count()
    active_delivery_partners = db.query(DeliveryPartner).filter(DeliveryPartner.is_available.is_(True)).count()

    orders = db.query(Order).all()
    total_orders = len(orders)
    delivered_orders = sum(1 for o in orders if o.status == "delivered")
    total_revenue = round(sum(o.total_amount for o in orders if o.status != "cancelled"), 2)

    daily_map = {}
    for o in orders:
        if not o.placed_at:
            continue
        d = o.placed_at.date().isoformat()
        if d not in daily_map:
            daily_map[d] = {"date": d, "orders": 0, "revenue": 0.0}
        daily_map[d]["orders"] += 1
        if o.status != "cancelled":
            daily_map[d]["revenue"] = round(daily_map[d]["revenue"] + o.total_amount, 2)
    daily_series = sorted(daily_map.values(), key=lambda x: x["date"])[-days:]

    rest_perf_rows = (
        db.query(
            Restaurant.name,
            func.count(Order.id).label("order_count"),
            func.coalesce(func.sum(Order.total_amount), 0.0).label("revenue"),
        )
        .outerjoin(Order, (Order.restaurant_id == Restaurant.id) & (Order.status != "cancelled"))
        .group_by(Restaurant.id, Restaurant.name)
        .order_by(func.sum(Order.total_amount).desc())
        .limit(8)
        .all()
    )
    restaurant_performance = [
        {"name": name, "orders": int(cnt or 0), "revenue": round(float(rev or 0.0), 2)}
        for name, cnt, rev in rest_perf_rows
    ]

    popular_items = (
        db.query(OrderItem.item_name_snapshot, func.sum(OrderItem.quantity).label("qty"))
        .join(Order, OrderItem.order_id == Order.id)
        .filter(Order.status != "cancelled")
        .group_by(OrderItem.item_name_snapshot)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(6)
        .all()
    )

    activities = (
        db.query(ActivityLog)
        .order_by(ActivityLog.created_at.desc())
        .limit(15)
        .all()
    )

    return {
        "kpis": {
            "total_customers": total_customers,
            "total_restaurants": total_restaurants,
            "pending_approvals": pending_approvals,
            "active_delivery_partners": active_delivery_partners,
            "total_orders": total_orders,
            "delivered_orders": delivered_orders,
            "completion_rate": round((delivered_orders / total_orders) * 100, 1) if total_orders else 0.0,
            "total_revenue": total_revenue,
        },
        "daily_series": daily_series,
        "restaurant_performance": restaurant_performance,
        "popular_items": [{"name": n, "quantity": int(q or 0)} for n, q in popular_items],
        "recent_activities": [
            {
                "id": a.id,
                "action": a.action,
                "entity_type": a.entity_type,
                "entity_id": a.entity_id,
                "details": a.details,
                "created_at": a.created_at,
            }
            for a in activities
        ],
    }


@router.get("/reports/orders.csv")
def export_orders_csv(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    orders = db.query(Order).order_by(Order.placed_at.desc()).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Order Number", "Customer", "Restaurant", "Status", "Payment Method", "Payment Status", "Subtotal", "Delivery Fee", "Tax", "Discount", "Total", "Placed At"])
    for o in orders:
        writer.writerow([
            o.order_number,
            o.customer.full_name if o.customer else "",
            o.restaurant.name if o.restaurant else "",
            o.status,
            o.payment_method,
            o.payment_status,
            o.subtotal,
            o.delivery_fee,
            o.tax_amount,
            o.discount_amount,
            o.total_amount,
            o.placed_at.isoformat() if o.placed_at else "",
        ])
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=dineflow-orders-report.csv"},
    )


@router.get("/users", response_model=List[UserOut])
def list_users(
    search: Optional[str] = None,
    role: Optional[str] = None,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    query = db.query(User)
    if search and search.strip():
        t = f"%{search.strip().lower()}%"
        query = query.filter(func.lower(User.full_name).like(t) | func.lower(User.email).like(t))
    if role and role != "all":
        query = query.filter(User.role == role)
    users = query.order_by(User.created_at.desc()).all()
    return [
        UserOut(
            id=u.id,
            full_name=u.full_name,
            email=u.email,
            phone=u.phone,
            role=u.role,
            is_active=u.is_active,
            avatar_url=u.avatar_url,
            default_location=u.customer_profile.default_location if u.customer_profile else "Downtown",
            dietary_preference=u.customer_profile.dietary_preference if u.customer_profile else "all",
            loyalty_points=u.customer_profile.loyalty_points if u.customer_profile else 0,
            created_at=u.created_at,
        )
        for u in users
    ]


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: AdminUserUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if user.id == current_user.id and payload.is_active is False:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot deactivate your own admin account.")

    if payload.role is not None:
        user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active

    create_notification(
        db,
        user_id=user.id,
        title="Account Updated",
        message=f"An administrator updated your account status (active={user.is_active}, role={user.role}).",
        notif_type="account",
    )
    log_activity(db, current_user.id, "admin.user_updated", "user", str(user.id), f"role={user.role}, active={user.is_active}")
    db.commit()
    db.refresh(user)
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        role=user.role,
        is_active=user.is_active,
        avatar_url=user.avatar_url,
        created_at=user.created_at,
    )


@router.get("/restaurants", response_model=List[RestaurantOut])
def admin_list_restaurants(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    query = db.query(Restaurant)
    if status_filter and status_filter != "all":
        query = query.filter(Restaurant.status == status_filter)
    return query.order_by(Restaurant.created_at.desc()).all()


@router.patch("/restaurants/{restaurant_id}/status", response_model=RestaurantOut)
def update_restaurant_status(
    restaurant_id: int,
    payload: AdminRestaurantStatusUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    restaurant = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found.")

    restaurant.status = payload.status
    create_notification(
        db,
        user_id=restaurant.owner_id,
        title=f"Restaurant {payload.status.title()}",
        message=f"{restaurant.name} status updated to {payload.status}. {payload.reason or ''}".strip(),
        notif_type="account",
        reference_id=str(restaurant.id),
    )
    log_activity(db, current_user.id, f"restaurant.{payload.status}", "restaurant", str(restaurant.id), restaurant.name)
    db.commit()
    db.refresh(restaurant)
    return restaurant


@router.get("/orders", response_model=List[OrderOut])
def admin_list_orders(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = None,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    query = db.query(Order)
    if status_filter and status_filter != "all":
        query = query.filter(Order.status == status_filter)
    if search and search.strip():
        query = query.filter(func.lower(Order.order_number).like(f"%{search.strip().lower()}%"))
    orders = query.order_by(Order.placed_at.desc()).all()
    return [serialize_order(o) for o in orders]


@router.post("/orders/{order_id}/refund", response_model=OrderOut)
def admin_refund_order(
    order_id: int,
    reason: str = "Refund approved by administrator",
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    if order.status != "cancelled":
        order.status = "cancelled"
        order.cancelled_at = datetime.now(timezone.utc)
        order.cancelled_by = "admin"
        order.cancellation_reason = reason
    mark_order_refunded(db, order)
    create_notification(
        db,
        user_id=order.customer_id,
        title="Refund Processed",
        message=f"Refund processed for order {order.order_number}.",
        notif_type="order",
        reference_id=str(order.id),
    )
    log_activity(db, current_user.id, "order.refunded", "order", str(order.id), order.order_number)
    db.commit()
    db.refresh(order)
    return serialize_order(order)


# Categories CRUD
@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def admin_create_category(
    payload: CategoryCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    slug = "".join(c.lower() if c.isalnum() else "-" for c in payload.name.strip()).strip("-")
    if db.query(Category).filter((Category.name == payload.name.strip()) | (Category.slug == slug)).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Category already exists.")
    cat = Category(
        name=payload.name.strip(),
        slug=slug,
        icon=payload.icon,
        image_url=payload.image_url,
        sort_order=payload.sort_order,
        is_active=payload.is_active,
    )
    db.add(cat)
    log_activity(db, current_user.id, "category.created", "category", payload.name)
    db.commit()
    db.refresh(cat)
    return cat


@router.delete("/categories/{category_id}")
def admin_delete_category(
    category_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    db.delete(cat)
    db.commit()
    return {"message": "Category deleted."}


# Coupons CRUD
@router.get("/coupons", response_model=List[CouponOut])
def admin_list_coupons(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return db.query(Coupon).order_by(Coupon.id.desc()).all()


@router.post("/coupons", response_model=CouponOut, status_code=status.HTTP_201_CREATED)
def admin_create_coupon(
    payload: CouponCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if db.query(Coupon).filter(Coupon.code == payload.code).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Coupon code already exists.")
    coupon = Coupon(**payload.model_dump())
    db.add(coupon)
    log_activity(db, current_user.id, "coupon.created", "coupon", coupon.code)
    db.commit()
    db.refresh(coupon)
    return coupon


@router.delete("/coupons/{coupon_id}")
def admin_delete_coupon(
    coupon_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    coupon = db.query(Coupon).filter(Coupon.id == coupon_id).first()
    if not coupon:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Coupon not found.")
    db.delete(coupon)
    db.commit()
    return {"message": "Coupon deleted."}


# Offers CRUD
@router.post("/offers", response_model=OfferOut, status_code=status.HTTP_201_CREATED)
def admin_create_offer(
    payload: OfferCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    offer = Offer(**payload.model_dump())
    db.add(offer)
    db.commit()
    db.refresh(offer)
    return offer


# Reviews moderation
@router.get("/reviews", response_model=List[ReviewOut])
def admin_list_reviews(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    rows = db.query(Review).order_by(Review.created_at.desc()).all()
    return [
        ReviewOut(
            id=r.id,
            order_id=r.order_id,
            customer_id=r.customer_id,
            customer_name=r.customer.full_name if r.customer else "Customer",
            restaurant_id=r.restaurant_id,
            restaurant_name=r.restaurant.name if r.restaurant else "",
            food_rating=r.food_rating,
            restaurant_rating=r.restaurant_rating,
            comment=r.comment,
            is_visible=r.is_visible,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.patch("/reviews/{review_id}/visibility")
def admin_toggle_review(
    review_id: int,
    is_visible: bool,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    review = db.query(Review).filter(Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found.")
    review.is_visible = is_visible
    review.moderated_by = current_user.id
    db.commit()
    return {"message": "Review visibility updated.", "is_visible": is_visible}


@router.get("/settings")
def admin_list_settings(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return db.query(PlatformSetting).order_by(PlatformSetting.key.asc()).all()


@router.put("/settings")
def admin_upsert_setting(
    payload: PlatformSettingUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    setting = db.query(PlatformSetting).filter(PlatformSetting.key == payload.key).first()
    if setting:
        setting.value = payload.value
        if payload.description is not None:
            setting.description = payload.description
    else:
        setting = PlatformSetting(**payload.model_dump())
        db.add(setting)
    log_activity(db, current_user.id, "setting.updated", "platform_setting", payload.key, payload.value)
    db.commit()
    db.refresh(setting)
    return setting
