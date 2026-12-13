from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.session import get_db
from app.models.models import (
    Category,
    DeliveryAssignment,
    DeliveryPartner,
    MenuItem,
    Order,
    OrderItem,
    Restaurant,
    User,
)
from app.routers.orders import serialize_order
from app.schemas.schemas import (
    MenuItemCreate,
    MenuItemOut,
    MenuItemUpdate,
    OrderOut,
    OrderStatusUpdate,
    RestaurantOut,
    RestaurantUpdate,
)
from app.services.notifications import create_notification, log_activity
from app.services.payments import mark_order_refunded

router = APIRouter(prefix="/owner", tags=["Restaurant Owner"])


def _get_owner_restaurant(db: Session, owner: User) -> Restaurant:
    restaurant = db.query(Restaurant).filter(Restaurant.owner_id == owner.id).first()
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No restaurant profile found for this owner account.",
        )
    return restaurant


@router.get("/restaurant", response_model=RestaurantOut)
def get_my_restaurant(
    current_user: User = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    return _get_owner_restaurant(db, current_user)


@router.put("/restaurant", response_model=RestaurantOut)
def update_my_restaurant(
    payload: RestaurantUpdate,
    current_user: User = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    restaurant = _get_owner_restaurant(db, current_user)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(restaurant, field, value)
    log_activity(db, current_user.id, "restaurant.updated", "restaurant", str(restaurant.id), restaurant.name)
    db.commit()
    db.refresh(restaurant)
    return restaurant


@router.get("/menu", response_model=List[MenuItemOut])
def list_owner_menu(
    current_user: User = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    restaurant = _get_owner_restaurant(db, current_user)
    rows = (
        db.query(MenuItem, Category.name)
        .outerjoin(Category, MenuItem.category_id == Category.id)
        .filter(MenuItem.restaurant_id == restaurant.id)
        .order_by(MenuItem.id.desc())
        .all()
    )
    out = []
    for item, cat_name in rows:
        m = MenuItemOut.model_validate(item)
        m.category_name = cat_name
        m.restaurant_name = restaurant.name
        out.append(m)
    return out


@router.post("/menu", response_model=MenuItemOut, status_code=status.HTTP_201_CREATED)
def create_menu_item(
    payload: MenuItemCreate,
    current_user: User = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    restaurant = _get_owner_restaurant(db, current_user)
    if payload.category_id is not None:
        cat = db.query(Category).filter(Category.id == payload.category_id).first()
        if not cat:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")

    item = MenuItem(restaurant_id=restaurant.id, **payload.model_dump())
    db.add(item)
    log_activity(db, current_user.id, "menu.created", "menu_item", payload.name, restaurant.name)
    db.commit()
    db.refresh(item)
    out = MenuItemOut.model_validate(item)
    out.category_name = item.category.name if item.category else None
    out.restaurant_name = restaurant.name
    return out


@router.put("/menu/{item_id}", response_model=MenuItemOut)
def update_menu_item(
    item_id: int,
    payload: MenuItemUpdate,
    current_user: User = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    restaurant = _get_owner_restaurant(db, current_user)
    item = db.query(MenuItem).filter(MenuItem.id == item_id, MenuItem.restaurant_id == restaurant.id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Menu item not found.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, field, value)
    db.commit()
    db.refresh(item)
    out = MenuItemOut.model_validate(item)
    out.category_name = item.category.name if item.category else None
    out.restaurant_name = restaurant.name
    return out


@router.delete("/menu/{item_id}")
def delete_menu_item(
    item_id: int,
    current_user: User = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    restaurant = _get_owner_restaurant(db, current_user)
    item = db.query(MenuItem).filter(MenuItem.id == item_id, MenuItem.restaurant_id == restaurant.id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Menu item not found.")
    db.delete(item)
    db.commit()
    return {"message": "Menu item deleted."}


@router.get("/orders", response_model=List[OrderOut])
def list_owner_orders(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: User = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    restaurant = _get_owner_restaurant(db, current_user)
    query = db.query(Order).filter(Order.restaurant_id == restaurant.id)
    if status_filter and status_filter != "all":
        query = query.filter(Order.status == status_filter)
    orders = query.order_by(Order.placed_at.desc()).all()
    return [serialize_order(o) for o in orders]


OWNER_TRANSITIONS = {
    "placed": {"accepted", "cancelled"},
    "accepted": {"preparing", "cancelled"},
    "preparing": {"ready_for_pickup", "cancelled"},
    "ready_for_pickup": {"out_for_delivery"},
}


@router.patch("/orders/{order_id}/status", response_model=OrderOut)
def update_owner_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    current_user: User = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    restaurant = _get_owner_restaurant(db, current_user)
    order = db.query(Order).filter(Order.id == order_id, Order.restaurant_id == restaurant.id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found for your restaurant.")

    allowed_next = OWNER_TRANSITIONS.get(order.status, set())
    if payload.status not in allowed_next:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot transition order from '{order.status}' to '{payload.status}'.",
        )

    now = datetime.now(timezone.utc)
    order.status = payload.status
    if payload.status == "accepted":
        order.accepted_at = now
        msg = f"Your order {order.order_number} was accepted by {restaurant.name}."
    elif payload.status == "preparing":
        order.preparing_at = now
        msg = f"{restaurant.name} is now preparing your order {order.order_number}."
    elif payload.status == "ready_for_pickup":
        order.ready_at = now
        msg = f"Order {order.order_number} is ready for pickup!"
        # Auto-assign an available delivery partner if none assigned yet
        if not order.delivery_partner_id:
            partner = (
                db.query(DeliveryPartner)
                .filter(DeliveryPartner.is_available.is_(True))
                .order_by(DeliveryPartner.total_deliveries.asc())
                .first()
            )
            if partner:
                order.delivery_partner_id = partner.id
                db.add(DeliveryAssignment(order_id=order.id, delivery_partner_id=partner.id, status="assigned"))
                create_notification(
                    db,
                    user_id=partner.user_id,
                    title="New Delivery Assigned",
                    message=f"Pickup order {order.order_number} from {restaurant.name}.",
                    notif_type="delivery",
                    reference_id=str(order.id),
                )
    elif payload.status == "out_for_delivery":
        order.picked_up_at = now
        msg = f"Order {order.order_number} is out for delivery!"
    elif payload.status == "cancelled":
        order.cancelled_at = now
        order.cancelled_by = "owner"
        order.cancellation_reason = payload.reason or "Rejected by restaurant"
        mark_order_refunded(db, order)
        msg = f"Order {order.order_number} was declined: {order.cancellation_reason}"
    else:
        msg = f"Order {order.order_number} updated to {payload.status}."

    create_notification(
        db,
        user_id=order.customer_id,
        title="Order Status Updated",
        message=msg,
        notif_type="order",
        reference_id=str(order.id),
    )
    log_activity(db, current_user.id, f"order.{payload.status}", "order", str(order.id), order.order_number)
    db.commit()
    db.refresh(order)
    return serialize_order(order)


@router.get("/analytics")
def owner_analytics(
    days: int = Query(default=14, ge=1, le=90),
    current_user: User = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    restaurant = _get_owner_restaurant(db, current_user)
    orders = db.query(Order).filter(Order.restaurant_id == restaurant.id).all()
    today_date = datetime.now(timezone.utc).date()

    total_orders = len(orders)
    pending_orders = sum(1 for o in orders if o.status in ("placed", "accepted", "preparing", "ready_for_pickup", "out_for_delivery"))
    completed_orders = sum(1 for o in orders if o.status == "delivered")
    cancelled_orders = sum(1 for o in orders if o.status == "cancelled")

    today_revenue = round(
        sum(
            o.total_amount
            for o in orders
            if o.status != "cancelled" and o.placed_at and o.placed_at.date() == today_date
        ),
        2,
    )
    total_revenue = round(sum(o.total_amount for o in orders if o.status != "cancelled"), 2)
    menu_count = db.query(MenuItem).filter(MenuItem.restaurant_id == restaurant.id).count()

    # Daily revenue series
    daily_map = {}
    for o in orders:
        if not o.placed_at:
            continue
        day_str = o.placed_at.date().isoformat()
        if day_str not in daily_map:
            daily_map[day_str] = {"date": day_str, "orders": 0, "revenue": 0.0}
        daily_map[day_str]["orders"] += 1
        if o.status != "cancelled":
            daily_map[day_str]["revenue"] = round(daily_map[day_str]["revenue"] + o.total_amount, 2)

    daily_series = sorted(daily_map.values(), key=lambda x: x["date"])[-days:]

    # Popular dishes
    popular_rows = (
        db.query(
            OrderItem.item_name_snapshot,
            func.sum(OrderItem.quantity).label("qty"),
            func.sum(OrderItem.line_total).label("rev"),
        )
        .join(Order, OrderItem.order_id == Order.id)
        .filter(Order.restaurant_id == restaurant.id, Order.status != "cancelled")
        .group_by(OrderItem.item_name_snapshot)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(6)
        .all()
    )
    popular_dishes = [
        {"name": name, "orders": int(qty or 0), "revenue": round(float(rev or 0.0), 2)}
        for name, qty, rev in popular_rows
    ]

    return {
        "restaurant": RestaurantOut.model_validate(restaurant),
        "kpis": {
            "total_orders": total_orders,
            "today_revenue": today_revenue,
            "total_revenue": total_revenue,
            "total_menu_items": menu_count,
            "pending_orders": pending_orders,
            "completed_orders": completed_orders,
            "cancelled_orders": cancelled_orders,
            "rating_avg": restaurant.rating_avg,
        },
        "daily_series": daily_series,
        "popular_dishes": popular_dishes,
    }
