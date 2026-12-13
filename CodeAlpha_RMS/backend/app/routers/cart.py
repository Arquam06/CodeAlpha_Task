from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.models import Cart, CartItem, Coupon, MenuItem, Restaurant, User
from app.schemas.schemas import CartItemAdd, CartItemOut, CartItemUpdate, CartOut, CouponValidateRequest

router = APIRouter(prefix="/cart", tags=["Shopping Cart"])


def _build_cart_response(cart: Cart | None) -> CartOut:
    if not cart or not cart.items:
        return CartOut()

    rest = cart.restaurant
    items_out = []
    subtotal = 0.0
    item_count = 0
    for ci in cart.items:
        mi = ci.menu_item
        if not mi:
            continue
        line_total = round(mi.price * ci.quantity, 2)
        subtotal += line_total
        item_count += ci.quantity
        items_out.append(
            CartItemOut(
                id=ci.id,
                menu_item_id=mi.id,
                name=mi.name,
                price=mi.price,
                image_url=mi.image_url,
                is_veg=mi.is_veg,
                is_available=mi.is_available,
                quantity=ci.quantity,
                line_total=line_total,
                special_instructions=ci.special_instructions,
            )
        )

    subtotal = round(subtotal, 2)
    delivery_fee = round(rest.delivery_fee, 2) if rest and items_out else 0.0
    tax_amount = round(subtotal * settings.TAX_RATE, 2)
    total_estimate = round(subtotal + delivery_fee + tax_amount, 2)

    return CartOut(
        id=cart.id,
        restaurant_id=cart.restaurant_id,
        restaurant_name=rest.name if rest else None,
        delivery_fee=delivery_fee,
        min_order_amount=rest.min_order_amount if rest else 0.0,
        items=items_out,
        subtotal=subtotal,
        tax_amount=tax_amount,
        total_estimate=total_estimate,
        item_count=item_count,
    )


def _get_or_create_cart(db: Session, user_id: int) -> Cart:
    cart = db.query(Cart).filter(Cart.user_id == user_id).first()
    if not cart:
        cart = Cart(user_id=user_id)
        db.add(cart)
        db.flush()
    return cart


@router.get("", response_model=CartOut)
def get_cart(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cart = db.query(Cart).filter(Cart.user_id == current_user.id).first()
    return _build_cart_response(cart)


@router.post("/items", response_model=CartOut)
def add_cart_item(
    payload: CartItemAdd,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    menu_item = db.query(MenuItem).filter(MenuItem.id == payload.menu_item_id).first()
    if not menu_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Menu item not found.")
    if not menu_item.is_available:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This dish is currently unavailable.")

    restaurant = db.query(Restaurant).filter(Restaurant.id == menu_item.restaurant_id).first()
    if not restaurant or restaurant.status != "approved" or not restaurant.is_open:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This restaurant is currently closed or unavailable for orders.",
        )

    cart = _get_or_create_cart(db, current_user.id)

    # Restaurant-specific cart validation
    if cart.restaurant_id and cart.restaurant_id != restaurant.id and cart.items:
        if not payload.replace_cart:
            existing_name = cart.restaurant.name if cart.restaurant else "another restaurant"
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Your cart contains items from {existing_name}. Clear cart to order from {restaurant.name}?",
            )
        for existing_item in list(cart.items):
            db.delete(existing_item)
        db.flush()

    cart.restaurant_id = restaurant.id

    existing_ci = (
        db.query(CartItem)
        .filter(CartItem.cart_id == cart.id, CartItem.menu_item_id == menu_item.id)
        .first()
    )
    if existing_ci:
        existing_ci.quantity += payload.quantity
        if payload.special_instructions is not None:
            existing_ci.special_instructions = payload.special_instructions
    else:
        db.add(
            CartItem(
                cart_id=cart.id,
                menu_item_id=menu_item.id,
                quantity=payload.quantity,
                special_instructions=payload.special_instructions,
            )
        )

    db.commit()
    db.refresh(cart)
    return _build_cart_response(cart)


@router.patch("/items/{item_id}", response_model=CartOut)
def update_cart_item(
    item_id: int,
    payload: CartItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cart = _get_or_create_cart(db, current_user.id)
    ci = db.query(CartItem).filter(CartItem.id == item_id, CartItem.cart_id == cart.id).first()
    if not ci:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found.")

    if payload.quantity <= 0:
        db.delete(ci)
        db.flush()
    else:
        ci.quantity = payload.quantity

    remaining = db.query(CartItem).filter(CartItem.cart_id == cart.id).count()
    if remaining == 0:
        cart.restaurant_id = None

    db.commit()
    db.refresh(cart)
    return _build_cart_response(cart)


@router.delete("/items/{item_id}", response_model=CartOut)
def remove_cart_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cart = _get_or_create_cart(db, current_user.id)
    ci = db.query(CartItem).filter(CartItem.id == item_id, CartItem.cart_id == cart.id).first()
    if not ci:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found.")
    db.delete(ci)
    db.flush()
    if db.query(CartItem).filter(CartItem.cart_id == cart.id).count() == 0:
        cart.restaurant_id = None
    db.commit()
    db.refresh(cart)
    return _build_cart_response(cart)


@router.delete("", response_model=CartOut)
def clear_cart(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cart = db.query(Cart).filter(Cart.user_id == current_user.id).first()
    if cart:
        db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
        cart.restaurant_id = None
        db.commit()
        db.refresh(cart)
    return _build_cart_response(cart)


def compute_coupon_discount(db: Session, code: str, subtotal: float) -> tuple[Coupon, float]:
    norm_code = code.strip().upper()
    coupon = db.query(Coupon).filter(Coupon.code == norm_code, Coupon.is_active.is_(True)).first()
    if not coupon:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid or inactive coupon code.")

    now = datetime.now(timezone.utc)
    if coupon.valid_until:
        vu = coupon.valid_until if coupon.valid_until.tzinfo else coupon.valid_until.replace(tzinfo=timezone.utc)
        if vu < now:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This coupon has expired.")
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Coupon usage limit reached.")
    if subtotal < coupon.min_order_amount:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Minimum order of ${coupon.min_order_amount:.2f} required for {coupon.code}.",
        )

    if coupon.discount_type == "percent":
        discount = round(subtotal * (coupon.discount_value / 100.0), 2)
        if coupon.max_discount is not None:
            discount = min(discount, coupon.max_discount)
    else:
        discount = min(round(coupon.discount_value, 2), subtotal)

    return coupon, round(discount, 2)


@router.post("/validate-coupon")
def validate_coupon(
    payload: CouponValidateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    coupon, discount = compute_coupon_discount(db, payload.code, payload.subtotal)
    return {
        "valid": True,
        "code": coupon.code,
        "title": coupon.title,
        "discount_amount": discount,
        "message": f"Coupon {coupon.code} applied! You save ${discount:.2f}.",
    }
