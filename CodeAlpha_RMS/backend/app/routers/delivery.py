from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.session import get_db
from app.models.models import DeliveryAssignment, DeliveryPartner, Order, User
from app.routers.orders import serialize_order
from app.schemas.schemas import DeliveryProfileUpdate, OrderOut
from app.services.notifications import create_notification, log_activity

router = APIRouter(prefix="/delivery", tags=["Delivery Partner"])


def _get_partner(db: Session, user: User) -> DeliveryPartner:
    dp = db.query(DeliveryPartner).filter(DeliveryPartner.user_id == user.id).first()
    if not dp:
        dp = DeliveryPartner(user_id=user.id)
        db.add(dp)
        db.commit()
        db.refresh(dp)
    return dp


@router.get("/profile")
def get_delivery_profile(
    current_user: User = Depends(require_roles("delivery")),
    db: Session = Depends(get_db),
):
    dp = _get_partner(db, current_user)
    orders = db.query(Order).filter(Order.delivery_partner_id == dp.id).all()
    active_count = sum(1 for o in orders if o.status in ("ready_for_pickup", "out_for_delivery"))
    completed_count = sum(1 for o in orders if o.status == "delivered")
    earnings_est = round(completed_count * 4.5, 2)
    return {
        "id": dp.id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "phone": current_user.phone,
        "vehicle_type": dp.vehicle_type,
        "vehicle_number": dp.vehicle_number,
        "zone": dp.zone,
        "is_available": dp.is_available,
        "total_deliveries": max(dp.total_deliveries, completed_count),
        "rating_avg": dp.rating_avg,
        "active_orders": active_count,
        "completed_orders": completed_count,
        "estimated_earnings": earnings_est,
    }


@router.put("/profile")
def update_delivery_profile(
    payload: DeliveryProfileUpdate,
    current_user: User = Depends(require_roles("delivery")),
    db: Session = Depends(get_db),
):
    dp = _get_partner(db, current_user)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(dp, field, value)
    db.commit()
    db.refresh(dp)
    return get_delivery_profile(current_user=current_user, db=db)


@router.get("/orders", response_model=List[OrderOut])
def list_delivery_orders(
    current_user: User = Depends(require_roles("delivery")),
    db: Session = Depends(get_db),
):
    dp = _get_partner(db, current_user)
    orders = (
        db.query(Order)
        .filter(
            (Order.delivery_partner_id == dp.id)
            | ((Order.status == "ready_for_pickup") & (Order.delivery_partner_id.is_(None)))
        )
        .order_by(Order.placed_at.desc())
        .all()
    )
    return [serialize_order(o) for o in orders]


@router.post("/orders/{order_id}/claim", response_model=OrderOut)
def claim_delivery_order(
    order_id: int,
    current_user: User = Depends(require_roles("delivery")),
    db: Session = Depends(get_db),
):
    dp = _get_partner(db, current_user)
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    if order.status != "ready_for_pickup" or (order.delivery_partner_id and order.delivery_partner_id != dp.id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Order is not available to claim.",
        )

    order.delivery_partner_id = dp.id
    assignment = db.query(DeliveryAssignment).filter(DeliveryAssignment.order_id == order.id).first()
    if not assignment:
        db.add(DeliveryAssignment(order_id=order.id, delivery_partner_id=dp.id, status="assigned"))
    db.commit()
    db.refresh(order)
    return serialize_order(order)


@router.post("/orders/{order_id}/pickup", response_model=OrderOut)
def pickup_order(
    order_id: int,
    current_user: User = Depends(require_roles("delivery")),
    db: Session = Depends(get_db),
):
    dp = _get_partner(db, current_user)
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    if order.delivery_partner_id not in (None, dp.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Order assigned to another partner.")
    if order.status != "ready_for_pickup":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Order must be 'ready_for_pickup' before pickup.",
        )

    now = datetime.now(timezone.utc)
    order.delivery_partner_id = dp.id
    order.status = "out_for_delivery"
    order.picked_up_at = now

    assignment = db.query(DeliveryAssignment).filter(DeliveryAssignment.order_id == order.id).first()
    if not assignment:
        assignment = DeliveryAssignment(order_id=order.id, delivery_partner_id=dp.id)
        db.add(assignment)
    assignment.status = "in_transit"
    assignment.picked_up_at = now

    create_notification(
        db,
        user_id=order.customer_id,
        title="Out for Delivery",
        message=f"{current_user.full_name} has picked up order {order.order_number} and is on the way!",
        notif_type="delivery",
        reference_id=str(order.id),
    )
    log_activity(db, current_user.id, "delivery.picked_up", "order", str(order.id), order.order_number)
    db.commit()
    db.refresh(order)
    return serialize_order(order)


@router.post("/orders/{order_id}/deliver", response_model=OrderOut)
def complete_delivery(
    order_id: int,
    current_user: User = Depends(require_roles("delivery")),
    db: Session = Depends(get_db),
):
    dp = _get_partner(db, current_user)
    order = db.query(Order).filter(Order.id == order_id, Order.delivery_partner_id == dp.id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assigned order not found.")
    if order.status != "out_for_delivery":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Order must be 'out_for_delivery' before marking delivered.",
        )

    now = datetime.now(timezone.utc)
    order.status = "delivered"
    order.delivered_at = now
    if order.payment_method == "cod" and order.payment_status == "pending":
        order.payment_status = "paid"
        for p in order.payments:
            if p.provider == "cod":
                p.status = "succeeded"

    assignment = db.query(DeliveryAssignment).filter(DeliveryAssignment.order_id == order.id).first()
    if assignment:
        assignment.status = "delivered"
        assignment.delivered_at = now

    dp.total_deliveries += 1
    create_notification(
        db,
        user_id=order.customer_id,
        title="Order Delivered",
        message=f"Order {order.order_number} has been delivered. Enjoy your meal!",
        notif_type="delivery",
        reference_id=str(order.id),
    )
    log_activity(db, current_user.id, "delivery.completed", "order", str(order.id), order.order_number)
    db.commit()
    db.refresh(order)
    return serialize_order(order)
