from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_roles
from app.db.session import get_db
from app.models.models import Notification, Order, Restaurant, Review, User
from app.schemas.schemas import NotificationOut, ReviewCreate, ReviewOut
from app.services.notifications import create_notification

router = APIRouter(tags=["Reviews & Notifications"])


@router.post("/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def submit_review(
    payload: ReviewCreate,
    current_user: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == payload.order_id, Order.customer_id == current_user.id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Eligible order not found.")
    if order.status != "delivered":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only delivered orders can be reviewed.",
        )
    if db.query(Review).filter(Review.order_id == order.id).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already reviewed this order.",
        )

    review = Review(
        order_id=order.id,
        customer_id=current_user.id,
        restaurant_id=order.restaurant_id,
        food_rating=payload.food_rating,
        restaurant_rating=payload.restaurant_rating,
        comment=payload.comment.strip(),
    )
    db.add(review)
    db.flush()

    # Recalculate restaurant rating average & count from visible reviews
    avg_val, cnt_val = (
        db.query(
            func.avg((Review.food_rating + Review.restaurant_rating) / 2.0),
            func.count(Review.id),
        )
        .filter(Review.restaurant_id == order.restaurant_id, Review.is_visible.is_(True))
        .first()
    )
    restaurant = db.query(Restaurant).filter(Restaurant.id == order.restaurant_id).first()
    if restaurant:
        restaurant.rating_avg = round(float(avg_val or 4.5), 2)
        restaurant.rating_count = int(cnt_val or 0)
        create_notification(
            db,
            user_id=restaurant.owner_id,
            title="New Customer Review",
            message=f"{current_user.full_name} rated {restaurant.name} {payload.restaurant_rating}/5.",
            notif_type="order",
            reference_id=str(order.id),
        )

    db.commit()
    db.refresh(review)
    return ReviewOut(
        id=review.id,
        order_id=review.order_id,
        customer_id=review.customer_id,
        customer_name=current_user.full_name,
        restaurant_id=review.restaurant_id,
        restaurant_name=restaurant.name if restaurant else None,
        food_rating=review.food_rating,
        restaurant_rating=review.restaurant_rating,
        comment=review.comment,
        is_visible=review.is_visible,
        created_at=review.created_at,
    )


@router.get("/reviews/recent", response_model=List[ReviewOut])
def recent_public_reviews(db: Session = Depends(get_db)):
    rows = (
        db.query(Review)
        .filter(Review.is_visible.is_(True))
        .order_by(Review.created_at.desc())
        .limit(6)
        .all()
    )
    return [
        ReviewOut(
            id=r.id,
            order_id=r.order_id,
            customer_id=r.customer_id,
            customer_name=r.customer.full_name if r.customer else "Verified Customer",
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


@router.get("/notifications", response_model=List[NotificationOut])
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(30)
        .all()
    )


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == current_user.id)
        .first()
    )
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    return {"message": "Marked as read."}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(Notification).filter(Notification.user_id == current_user.id, Notification.is_read.is_(False)).update(
        {"is_read": True}
    )
    db.commit()
    return {"message": "All notifications marked as read."}
