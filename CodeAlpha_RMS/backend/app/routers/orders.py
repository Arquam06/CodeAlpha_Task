import json
import secrets
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_current_user, require_roles
from app.db.session import get_db
from app.models.models import (
    Address,
    Cart,
    CartItem,
    DeliveryPartner,
    MenuItem,
    Order,
    OrderItem,
    Restaurant,
    User,
)
from app.routers.cart import compute_coupon_discount
from app.schemas.schemas import CheckoutRequest, OrderItemOut, OrderOut, PaymentOut
from app.services.notifications import create_notification, log_activity
from app.services.payments import (
    get_payment_gateway_status,
    mark_order_refunded,
    process_order_payment,
)

router = APIRouter(prefix="/orders", tags=["Orders & Checkout"])


def serialize_order(order: Order) -> OrderOut:
    try:
        addr = json.loads(order.address_snapshot) if order.address_snapshot else {}
    except Exception:
        addr = {"raw": order.address_snapshot}

    dp_name = None
    if order.delivery_partner and order.delivery_partner.user:
        dp_name = order.delivery_partner.user.full_name

    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        customer_id=order.customer_id,
        customer_name=order.customer.full_name if order.customer else None,
        customer_phone=order.customer.phone if order.customer else None,
        restaurant_id=order.restaurant_id,
        restaurant_name=order.restaurant.name if order.restaurant else None,
        restaurant_address=order.restaurant.address if order.restaurant else None,
        delivery_partner_id=order.delivery_partner_id,
        delivery_partner_name=dp_name,
        address_snapshot=addr,
        status=order.status,
        cancellation_reason=order.cancellation_reason,
        cancelled_by=order.cancelled_by,
        subtotal=order.subtotal,
        delivery_fee=order.delivery_fee,
        tax_amount=order.tax_amount,
        discount_amount=order.discount_amount,
        total_amount=order.total_amount,
        coupon_code=order.coupon_code,
        special_instructions=order.special_instructions,
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        placed_at=order.placed_at,
        accepted_at=order.accepted_at,
        preparing_at=order.preparing_at,
        ready_at=order.ready_at,
        picked_up_at=order.picked_up_at,
        delivered_at=order.delivered_at,
        cancelled_at=order.cancelled_at,
        items=[OrderItemOut.model_validate(i) for i in order.items],
        payments=[PaymentOut.model_validate(p) for p in order.payments],
        has_review=order.review is not None,
    )


@router.get("/payment-methods")
def payment_methods():
    return get_payment_gateway_status()


@router.post("/checkout", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def checkout(
    payload: CheckoutRequest,
    current_user: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
):
    cart = db.query(Cart).filter(Cart.user_id == current_user.id).first()
    if not cart or not cart.items or not cart.restaurant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your cart is empty.")

    restaurant = db.query(Restaurant).filter(Restaurant.id == cart.restaurant_id).first()
    if not restaurant or restaurant.status != "approved" or not restaurant.is_open:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Restaurant is currently unavailable for orders.",
        )

    # Resolve address
    addr_dict = None
    if payload.address_id is not None:
        addr = (
            db.query(Address)
            .filter(Address.id == payload.address_id, Address.user_id == current_user.id)
            .first()
        )
        if not addr:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected address not found.")
        addr_dict = {
            "label": addr.label,
            "street": addr.street,
            "city": addr.city,
            "state": addr.state,
            "postal_code": addr.postal_code,
            "landmark": addr.landmark,
        }
    elif payload.new_address is not None:
        na = payload.new_address
        new_addr = Address(
            user_id=current_user.id,
            label=na.label.strip(),
            street=na.street.strip(),
            city=na.city.strip(),
            state=na.state.strip(),
            postal_code=na.postal_code.strip(),
            landmark=na.landmark.strip() if na.landmark else None,
            is_default=na.is_default,
        )
        if na.is_default:
            db.query(Address).filter(Address.user_id == current_user.id).update({"is_default": False})
        db.add(new_addr)
        addr_dict = {
            "label": new_addr.label,
            "street": new_addr.street,
            "city": new_addr.city,
            "state": new_addr.state,
            "postal_code": new_addr.postal_code,
            "landmark": new_addr.landmark,
        }
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please select a saved address or enter a delivery address.",
        )

    # Validate items & compute totals
    subtotal = 0.0
    order_items_to_create = []
    for ci in cart.items:
        mi = db.query(MenuItem).filter(MenuItem.id == ci.menu_item_id).first()
        if not mi or not mi.is_available:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Item '{mi.name if mi else 'Unknown'}' is no longer available.",
            )
        line_total = round(mi.price * ci.quantity, 2)
        subtotal += line_total
        order_items_to_create.append(
            OrderItem(
                menu_item_id=mi.id,
                item_name_snapshot=mi.name,
                item_price_snapshot=mi.price,
                is_veg_snapshot=mi.is_veg,
                quantity=ci.quantity,
                line_total=line_total,
            )
        )

    subtotal = round(subtotal, 2)
    if subtotal < restaurant.min_order_amount:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Minimum order amount for {restaurant.name} is ${restaurant.min_order_amount:.2f}.",
        )

    discount_amount = 0.0
    applied_coupon = None
    if payload.coupon_code and payload.coupon_code.strip():
        applied_coupon, discount_amount = compute_coupon_discount(db, payload.coupon_code, subtotal)

    delivery_fee = round(restaurant.delivery_fee, 2)
    tax_amount = round(subtotal * settings.TAX_RATE, 2)
    total_amount = max(0.0, round(subtotal + delivery_fee + tax_amount - discount_amount, 2))

    order_num = f"DF-{datetime.now(timezone.utc).strftime('%y%m%d')}-{secrets.token_hex(3).upper()}"
    order = Order(
        order_number=order_num,
        customer_id=current_user.id,
        restaurant_id=restaurant.id,
        address_snapshot=json.dumps(addr_dict),
        status="placed",
        subtotal=subtotal,
        delivery_fee=delivery_fee,
        tax_amount=tax_amount,
        discount_amount=discount_amount,
        total_amount=total_amount,
        coupon_code=applied_coupon.code if applied_coupon else None,
        special_instructions=payload.special_instructions,
        payment_method=payload.payment_method,
        payment_status="pending",
    )
    db.add(order)
    db.flush()

    for oi in order_items_to_create:
        oi.order_id = order.id
        db.add(oi)

    try:
        pay_result = process_order_payment(
            db,
            order=order,
            user_id=current_user.id,
            payment_method=payload.payment_method,
            simulate_failure=payload.simulate_payment_failure,
        )
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    order.payment_status = pay_result.order_payment_status

    if pay_result.status == "failed":
        order.status = "cancelled"
        order.cancellation_reason = pay_result.failure_reason
        order.cancelled_by = "system"
        order.cancelled_at = datetime.now(timezone.utc)
        create_notification(
            db,
            user_id=current_user.id,
            title="Payment Failed",
            message=f"Payment for order {order.order_number} could not be processed ({pay_result.transaction_ref}).",
            notif_type="order",
            reference_id=str(order.id),
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={
                "message": pay_result.failure_reason,
                "transaction_ref": pay_result.transaction_ref,
                "order_id": order.id,
                "order_number": order.order_number,
            },
        )

    if applied_coupon:
        applied_coupon.used_count += 1

    if current_user.customer_profile:
        current_user.customer_profile.loyalty_points += int(total_amount)

    # Clear cart
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    cart.restaurant_id = None

    create_notification(
        db,
        user_id=current_user.id,
        title="Order Placed",
        message=f"Order {order.order_number} from {restaurant.name} has been placed.",
        notif_type="order",
        reference_id=str(order.id),
    )
    create_notification(
        db,
        user_id=restaurant.owner_id,
        title="New Order Received",
        message=f"New order {order.order_number} (${total_amount:.2f}) from {current_user.full_name}.",
        notif_type="order",
        reference_id=str(order.id),
    )
    log_activity(db, current_user.id, "order.placed", "order", str(order.id), order.order_number)

    db.commit()
    db.refresh(order)
    return serialize_order(order)


@router.get("", response_model=List[OrderOut])
def list_my_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    orders = (
        db.query(Order)
        .filter(Order.customer_id == current_user.id)
        .order_by(Order.placed_at.desc())
        .all()
    )
    return [serialize_order(o) for o in orders]


@router.get("/{order_id}", response_model=OrderOut)
def get_order_detail(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    allowed = False
    if current_user.role == "admin":
        allowed = True
    elif order.customer_id == current_user.id:
        allowed = True
    elif current_user.role == "owner" and order.restaurant and order.restaurant.owner_id == current_user.id:
        allowed = True
    elif current_user.role == "delivery":
        dp = db.query(DeliveryPartner).filter(DeliveryPartner.user_id == current_user.id).first()
        if dp and (order.delivery_partner_id == dp.id or order.status == "ready_for_pickup"):
            allowed = True

    if not allowed:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this order.")

    return serialize_order(order)


@router.post("/{order_id}/cancel", response_model=OrderOut)
def cancel_order(
    order_id: int,
    reason: str = "Cancelled by customer",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    if current_user.role == "customer":
        if order.customer_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your order.")
        if order.status not in ("placed", "accepted"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Orders already in preparation or delivery cannot be cancelled online.",
            )
    elif current_user.role == "owner":
        if not order.restaurant or order.restaurant.owner_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your restaurant order.")
        if order.status in ("delivered", "cancelled"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot cancel a completed order.")
    elif current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to cancel this order.")

    order.status = "cancelled"
    order.cancellation_reason = reason.strip() or "Cancelled"
    order.cancelled_by = current_user.role
    order.cancelled_at = datetime.now(timezone.utc)
    mark_order_refunded(db, order)

    create_notification(
        db,
        user_id=order.customer_id,
        title="Order Cancelled",
        message=f"Order {order.order_number} was cancelled. {order.cancellation_reason}",
        notif_type="order",
        reference_id=str(order.id),
    )
    if order.restaurant:
        create_notification(
            db,
            user_id=order.restaurant.owner_id,
            title="Order Cancelled",
            message=f"Order {order.order_number} has been cancelled.",
            notif_type="order",
            reference_id=str(order.id),
        )
    log_activity(db, current_user.id, "order.cancelled", "order", str(order.id), order.cancellation_reason)
    db.commit()
    db.refresh(order)
    return serialize_order(order)


@router.post("/{order_id}/reorder")
def reorder(
    order_id: int,
    current_user: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id, Order.customer_id == current_user.id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    restaurant = db.query(Restaurant).filter(Restaurant.id == order.restaurant_id).first()
    if not restaurant or restaurant.status != "approved" or not restaurant.is_open:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Restaurant is currently unavailable.")

    cart = db.query(Cart).filter(Cart.user_id == current_user.id).first()
    if not cart:
        cart = Cart(user_id=current_user.id)
        db.add(cart)
        db.flush()

    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    cart.restaurant_id = restaurant.id

    added = 0
    for oi in order.items:
        if not oi.menu_item_id:
            continue
        mi = db.query(MenuItem).filter(MenuItem.id == oi.menu_item_id, MenuItem.is_available.is_(True)).first()
        if mi:
            db.add(CartItem(cart_id=cart.id, menu_item_id=mi.id, quantity=oi.quantity))
            added += 1

    if added == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="None of the items from this order are currently available.",
        )

    db.commit()
    return {"message": f"Added {added} item(s) from {restaurant.name} to your cart."}
