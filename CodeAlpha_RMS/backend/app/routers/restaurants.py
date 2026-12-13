from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import asc, desc, func
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.models import Category, MenuItem, Offer, Restaurant, Review
from app.schemas.schemas import CategoryOut, MenuItemOut, OfferOut, RestaurantOut, ReviewOut

router = APIRouter(tags=["Public Discovery"])


@router.get("/categories", response_model=List[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return (
        db.query(Category)
        .filter(Category.is_active.is_(True))
        .order_by(Category.sort_order.asc(), Category.name.asc())
        .all()
    )


@router.get("/offers", response_model=List[OfferOut])
def list_offers(db: Session = Depends(get_db)):
    return db.query(Offer).filter(Offer.is_active.is_(True)).order_by(Offer.id.desc()).all()


@router.get("/dishes/trending", response_model=List[MenuItemOut])
def list_trending_dishes(
    limit: int = Query(default=8, ge=1, le=24),
    veg_only: Optional[bool] = None,
    category_slug: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = (
        db.query(MenuItem, Restaurant.name, Category.name)
        .join(Restaurant, MenuItem.restaurant_id == Restaurant.id)
        .outerjoin(Category, MenuItem.category_id == Category.id)
        .filter(
            Restaurant.status == "approved",
            MenuItem.is_available.is_(True),
        )
    )
    if veg_only is True:
        query = query.filter(MenuItem.is_veg.is_(True))
    elif veg_only is False:
        query = query.filter(MenuItem.is_veg.is_(False))

    if category_slug:
        query = query.filter(Category.slug == category_slug)

    rows = (
        query.order_by(MenuItem.is_popular.desc(), MenuItem.is_recommended.desc(), MenuItem.id.asc())
        .limit(limit)
        .all()
    )
    result = []
    for item, rest_name, cat_name in rows:
        out = MenuItemOut.model_validate(item)
        out.restaurant_name = rest_name
        out.category_name = cat_name
        result.append(out)
    return result


@router.get("/restaurants", response_model=List[RestaurantOut])
def list_restaurants(
    search: Optional[str] = None,
    city: Optional[str] = None,
    cuisine: Optional[str] = None,
    veg_only: Optional[bool] = None,
    dietary: Optional[str] = Query(default=None, pattern="^(all|veg|non_veg)$"),
    price_tier: Optional[str] = None,
    min_rating: Optional[float] = Query(default=None, ge=0, le=5),
    open_only: Optional[bool] = None,
    sort_by: str = Query(default="rating", pattern="^(rating|delivery_time|delivery_fee|name)$"),
    db: Session = Depends(get_db),
):
    query = db.query(Restaurant).filter(Restaurant.status == "approved")

    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        matching_rest_ids = (
            db.query(MenuItem.restaurant_id)
            .filter(func.lower(MenuItem.name).like(term) | func.lower(MenuItem.description).like(term))
        )
        query = query.filter(
            func.lower(Restaurant.name).like(term)
            | func.lower(Restaurant.cuisine_type).like(term)
            | func.lower(Restaurant.description).like(term)
            | Restaurant.id.in_(matching_rest_ids)
        )

    if city and city.strip() and city.strip().lower() != "all":
        query = query.filter(func.lower(Restaurant.city) == city.strip().lower())

    if cuisine and cuisine.strip() and cuisine.strip().lower() != "all":
        query = query.filter(func.lower(Restaurant.cuisine_type).like(f"%{cuisine.strip().lower()}%"))

    if price_tier and price_tier in ("$", "$$", "$$$"):
        query = query.filter(Restaurant.price_tier == price_tier)

    if min_rating is not None:
        query = query.filter(Restaurant.rating_avg >= min_rating)

    if open_only is True:
        query = query.filter(Restaurant.is_open.is_(True))

    if veg_only is True or dietary == "veg":
        veg_rest_ids = db.query(MenuItem.restaurant_id).filter(MenuItem.is_veg.is_(True), MenuItem.is_available.is_(True))
        query = query.filter(Restaurant.id.in_(veg_rest_ids))
    elif dietary == "non_veg":
        nonveg_rest_ids = db.query(MenuItem.restaurant_id).filter(MenuItem.is_veg.is_(False), MenuItem.is_available.is_(True))
        query = query.filter(Restaurant.id.in_(nonveg_rest_ids))

    if sort_by == "rating":
        query = query.order_by(desc(Restaurant.is_open), desc(Restaurant.rating_avg), desc(Restaurant.rating_count))
    elif sort_by == "delivery_time":
        query = query.order_by(desc(Restaurant.is_open), asc(Restaurant.avg_prep_mins))
    elif sort_by == "delivery_fee":
        query = query.order_by(desc(Restaurant.is_open), asc(Restaurant.delivery_fee))
    else:
        query = query.order_by(asc(Restaurant.name))

    return query.all()


@router.get("/restaurants/{slug_or_id}")
def get_restaurant_detail(slug_or_id: str, db: Session = Depends(get_db)):
    if slug_or_id.isdigit():
        restaurant = db.query(Restaurant).filter(Restaurant.id == int(slug_or_id)).first()
    else:
        restaurant = db.query(Restaurant).filter(Restaurant.slug == slug_or_id).first()

    if not restaurant or restaurant.status != "approved":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found.")

    menu_rows = (
        db.query(MenuItem, Category.name)
        .outerjoin(Category, MenuItem.category_id == Category.id)
        .filter(MenuItem.restaurant_id == restaurant.id)
        .order_by(MenuItem.is_popular.desc(), MenuItem.name.asc())
        .all()
    )

    menu_items = []
    for item, cat_name in menu_rows:
        out = MenuItemOut.model_validate(item)
        out.category_name = cat_name or "Chef's Specials"
        out.restaurant_name = restaurant.name
        menu_items.append(out)

    reviews_rows = (
        db.query(Review)
        .filter(Review.restaurant_id == restaurant.id, Review.is_visible.is_(True))
        .order_by(Review.created_at.desc())
        .limit(20)
        .all()
    )
    reviews = [
        ReviewOut(
            id=r.id,
            order_id=r.order_id,
            customer_id=r.customer_id,
            customer_name=r.customer.full_name if r.customer else "Verified Customer",
            restaurant_id=r.restaurant_id,
            restaurant_name=restaurant.name,
            food_rating=r.food_rating,
            restaurant_rating=r.restaurant_rating,
            comment=r.comment,
            is_visible=r.is_visible,
            created_at=r.created_at,
        )
        for r in reviews_rows
    ]

    return {
        "restaurant": RestaurantOut.model_validate(restaurant),
        "menu_items": menu_items,
        "reviews": reviews,
    }
