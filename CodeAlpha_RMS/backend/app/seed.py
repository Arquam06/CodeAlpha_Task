import json
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.db.session import Base, SessionLocal, engine
from app.models.models import (
    ActivityLog,
    Address,
    Cart,
    Category,
    Coupon,
    CustomerProfile,
    DeliveryAssignment,
    DeliveryPartner,
    MenuItem,
    Notification,
    Offer,
    Order,
    OrderItem,
    Payment,
    PlatformSetting,
    Restaurant,
    RestaurantStaff,
    Review,
    User,
)


def _ensure_env_admin(db: Session) -> None:
    if not (settings.INITIAL_ADMIN_EMAIL and settings.INITIAL_ADMIN_PASSWORD):
        return
    email_norm = settings.INITIAL_ADMIN_EMAIL.strip().lower()
    existing = db.query(User).filter(User.email == email_norm).first()
    if existing:
        return
    db.add(
        User(
            full_name=settings.INITIAL_ADMIN_NAME.strip() or "Platform Admin",
            email=email_norm,
            phone="+1 555-0100",
            password_hash=hash_password(settings.INITIAL_ADMIN_PASSWORD),
            role="admin",
            is_active=True,
        )
    )
    db.commit()


def seed_database(db: Session) -> None:
    if db.query(User).count() > 0:
        _ensure_env_admin(db)
        return

    now = datetime.now(timezone.utc)
    demo_pwd = hash_password("DineFlow@2026")
    admin_email = settings.INITIAL_ADMIN_EMAIL.strip().lower() if settings.INITIAL_ADMIN_EMAIL else "admin@dineflow.app"
    admin_pwd = (
        hash_password(settings.INITIAL_ADMIN_PASSWORD)
        if settings.INITIAL_ADMIN_PASSWORD
        else demo_pwd
    )

    # 1. Users (Admin, Customers, Owners, Delivery Partners)
    admin = User(
        full_name=settings.INITIAL_ADMIN_NAME.strip() or "Elena Vance",
        email=admin_email,
        phone="+1 555-0100",
        password_hash=admin_pwd,
        role="admin",
        is_active=True,
    )
    customer1 = User(
        full_name="Aarav Mehta",
        email="customer@dineflow.app",
        phone="+1 555-0142",
        password_hash=demo_pwd,
        role="customer",
        is_active=True,
    )
    customer2 = User(
        full_name="Maya Lin",
        email="maya@dineflow.app",
        phone="+1 555-0188",
        password_hash=demo_pwd,
        role="customer",
        is_active=True,
    )
    owner1 = User(
        full_name="Marco Bellini",
        email="owner@dineflow.app",
        phone="+1 555-0201",
        password_hash=demo_pwd,
        role="owner",
        is_active=True,
    )
    owner2 = User(
        full_name="Kenji Takahashi",
        email="kenji@dineflow.app",
        phone="+1 555-0202",
        password_hash=demo_pwd,
        role="owner",
        is_active=True,
    )
    owner3 = User(
        full_name="Priya Kapoor",
        email="priya@dineflow.app",
        phone="+1 555-0203",
        password_hash=demo_pwd,
        role="owner",
        is_active=True,
    )
    owner4 = User(
        full_name="Liam O'Connor",
        email="liam@dineflow.app",
        phone="+1 555-0204",
        password_hash=demo_pwd,
        role="owner",
        is_active=True,
    )
    owner5 = User(
        full_name="Sofia Morales",
        email="sofia@dineflow.app",
        phone="+1 555-0205",
        password_hash=demo_pwd,
        role="owner",
        is_active=True,
    )
    driver1 = User(
        full_name="Marcus Cole",
        email="delivery@dineflow.app",
        phone="+1 555-0301",
        password_hash=demo_pwd,
        role="delivery",
        is_active=True,
    )
    driver2 = User(
        full_name="Nadia Hassan",
        email="nadia.delivery@dineflow.app",
        phone="+1 555-0302",
        password_hash=demo_pwd,
        role="delivery",
        is_active=True,
    )

    db.add_all([admin, customer1, customer2, owner1, owner2, owner3, owner4, owner5, driver1, driver2])
    db.flush()

    # Profiles & Carts
    db.add_all([
        CustomerProfile(user_id=customer1.id, default_location="Downtown", dietary_preference="all", loyalty_points=420),
        CustomerProfile(user_id=customer2.id, default_location="Midtown", dietary_preference="veg", loyalty_points=190),
        Cart(user_id=customer1.id),
        Cart(user_id=customer2.id),
    ])

    # Addresses
    addr1 = Address(
        user_id=customer1.id,
        label="Home",
        street="742 Evergreen Terrace, Apt 4B",
        city="Downtown",
        state="CA",
        postal_code="94105",
        landmark="Opposite Emerald Park",
        is_default=True,
    )
    addr2 = Address(
        user_id=customer1.id,
        label="Work",
        street="500 Howard Street, Floor 9",
        city="Downtown",
        state="CA",
        postal_code="94105",
        landmark="Suite 904",
        is_default=False,
    )
    addr3 = Address(
        user_id=customer2.id,
        label="Home",
        street="210 Valencia St",
        city="Midtown",
        state="CA",
        postal_code="94103",
        is_default=True,
    )
    db.add_all([addr1, addr2, addr3])

    # Delivery Partners
    dp1 = DeliveryPartner(
        user_id=driver1.id,
        vehicle_type="Electric Bike",
        vehicle_number="DF-EB-104",
        zone="Downtown",
        is_available=True,
        total_deliveries=48,
        rating_avg=4.9,
    )
    dp2 = DeliveryPartner(
        user_id=driver2.id,
        vehicle_type="Scooter",
        vehicle_number="DF-SC-209",
        zone="Midtown",
        is_available=True,
        total_deliveries=31,
        rating_avg=4.8,
    )
    db.add_all([dp1, dp2])
    db.flush()

    # Categories
    categories_data = [
        ("Artisan Bowls", "artisan-bowls", "Salad", "/uploads/seed/hero-mediterranean.jpg", 1),
        ("Wood-Fired Pizza", "wood-fired-pizza", "Pizza", "/uploads/seed/pizza-margherita.jpg", 2),
        ("Sushi & Ramen", "sushi-ramen", "Fish", "/uploads/seed/sushi-ramen.jpg", 3),
        ("Indian Classics", "indian-classics", "Flame", "/uploads/seed/butter-chicken.jpg", 4),
        ("Gourmet Burgers", "gourmet-burgers", "Beef", "/uploads/seed/smash-burger.jpg", 5),
        ("Tandoori & Grill", "tandoori-grill", "UtensilsCrossed", "/uploads/seed/paneer-tikka.jpg", 6),
        ("Desserts & Matcha", "desserts-matcha", "Coffee", "/uploads/seed/tiramisu-matcha.jpg", 7),
    ]
    cat_objs = {}
    for name, slug, icon, img, order_idx in categories_data:
        c = Category(name=name, slug=slug, icon=icon, image_url=img, sort_order=order_idx, is_active=True)
        db.add(c)
        cat_objs[slug] = c
    db.flush()

    # Restaurants (4 approved + 1 pending for admin approval demo)
    r_olive = Restaurant(
        owner_id=owner1.id,
        name="Olive & Fig Bistro",
        slug="olive-and-fig-bistro",
        description="Mediterranean harvest bowls, wood-fired flatbreads, and seasonal farm-to-table plates crafted daily.",
        cuisine_type="Mediterranean, Pizza",
        address="128 Botanical Ave, Downtown",
        city="Downtown",
        phone="+1 555-0201",
        logo_url="/uploads/seed/bistro-interior.jpg",
        cover_url="/uploads/seed/hero-mediterranean.jpg",
        status="approved",
        is_open=True,
        delivery_fee=2.49,
        min_order_amount=12.0,
        avg_prep_mins=22,
        rating_avg=4.8,
        rating_count=1,
        price_tier="$$",
        operating_hours=json.dumps({"mon_fri": "10:00 - 22:30", "sat_sun": "09:30 - 23:30"}),
    )
    r_kuro = Restaurant(
        owner_id=owner2.id,
        name="Kuro Ramen & Sushi Bar",
        slug="kuro-ramen-sushi",
        description="24-hour simmered tonkotsu broths, sustainably sourced nigiri, and delicate hand-crafted gyoza.",
        cuisine_type="Japanese, Sushi, Ramen",
        address="88 Lantern Lane, Downtown",
        city="Downtown",
        phone="+1 555-0202",
        logo_url="/uploads/seed/sushi-ramen.jpg",
        cover_url="/uploads/seed/sushi-ramen.jpg",
        status="approved",
        is_open=True,
        delivery_fee=3.49,
        min_order_amount=15.0,
        avg_prep_mins=28,
        rating_avg=4.9,
        rating_count=1,
        price_tier="$$$",
        operating_hours=json.dumps({"mon_sun": "11:30 - 23:00"}),
    )
    r_saffron = Restaurant(
        owner_id=owner3.id,
        name="Saffron Courtyard",
        slug="saffron-courtyard",
        description="Slow-simmered curries, charcoal tandoori platters, and hand-stretched garlic naan made to order.",
        cuisine_type="Indian, Tandoori",
        address="412 Spice Market Rd, Midtown",
        city="Midtown",
        phone="+1 555-0203",
        logo_url="/uploads/seed/paneer-tikka.jpg",
        cover_url="/uploads/seed/butter-chicken.jpg",
        status="approved",
        is_open=True,
        delivery_fee=1.99,
        min_order_amount=10.0,
        avg_prep_mins=25,
        rating_avg=4.7,
        rating_count=1,
        price_tier="$$",
        operating_hours=json.dumps({"mon_sun": "11:00 - 23:00"}),
    )
    r_hearth = Restaurant(
        owner_id=owner4.id,
        name="Hearth & Brioche Kitchen",
        slug="hearth-and-brioche",
        description="Dry-aged double smash burgers, rosemary truffle fries, and artisan pistachio tiramisu.",
        cuisine_type="American, Burgers, Desserts",
        address="65 Union Square, Downtown",
        city="Downtown",
        phone="+1 555-0204",
        logo_url="/uploads/seed/smash-burger.jpg",
        cover_url="/uploads/seed/pizza-margherita.jpg",
        status="approved",
        is_open=True,
        delivery_fee=2.99,
        min_order_amount=12.0,
        avg_prep_mins=20,
        rating_avg=4.6,
        rating_count=1,
        price_tier="$",
        operating_hours=json.dumps({"mon_sun": "10:30 - 23:45"}),
    )
    r_pending = Restaurant(
        owner_id=owner5.id,
        name="Verde Matcha & Tartine",
        slug="verde-matcha-tartine",
        description="Ceremonial grade matcha drinks, sourdough tartines, and organic pastries awaiting platform approval.",
        cuisine_type="Cafe, Desserts",
        address="19 Grove Street, Midtown",
        city="Midtown",
        phone="+1 555-0205",
        logo_url="/uploads/seed/tiramisu-matcha.jpg",
        cover_url="/uploads/seed/tiramisu-matcha.jpg",
        status="pending",
        is_open=True,
        delivery_fee=1.99,
        min_order_amount=8.0,
        avg_prep_mins=15,
        rating_avg=4.5,
        rating_count=0,
        price_tier="$",
    )
    db.add_all([r_olive, r_kuro, r_saffron, r_hearth, r_pending])
    db.flush()

    db.add_all([
        RestaurantStaff(restaurant_id=r_olive.id, user_id=owner1.id, staff_role="owner"),
        RestaurantStaff(restaurant_id=r_kuro.id, user_id=owner2.id, staff_role="owner"),
        RestaurantStaff(restaurant_id=r_saffron.id, user_id=owner3.id, staff_role="owner"),
        RestaurantStaff(restaurant_id=r_hearth.id, user_id=owner4.id, staff_role="owner"),
        RestaurantStaff(restaurant_id=r_pending.id, user_id=owner5.id, staff_role="owner"),
    ])

    # Menu Items
    items = [
        # Olive & Fig Bistro
        MenuItem(
            restaurant_id=r_olive.id,
            category_id=cat_objs["artisan-bowls"].id,
            name="Mediterranean Herb Chicken Bowl",
            description="Charred za'atar chicken, avocado, whipped hummus, pomegranate, quinoa, and warm pita.",
            price=16.50,
            image_url="/uploads/seed/hero-mediterranean.jpg",
            is_veg=False,
            is_available=True,
            is_popular=True,
            is_recommended=True,
            prep_mins=15,
        ),
        MenuItem(
            restaurant_id=r_olive.id,
            category_id=cat_objs["wood-fired-pizza"].id,
            name="Wood-Fired Margherita Classica",
            description="San Marzano tomatoes, fior di latte buffalo mozzarella, sweet basil, extra-virgin olive oil.",
            price=15.00,
            image_url="/uploads/seed/pizza-margherita.jpg",
            is_veg=True,
            is_available=True,
            is_popular=True,
            is_recommended=True,
            prep_mins=14,
        ),
        MenuItem(
            restaurant_id=r_olive.id,
            category_id=cat_objs["artisan-bowls"].id,
            name="Roasted Falafel & Tahini Grain Bowl",
            description="Crispy herb falafel, heirloom greens, pickled turnip, roasted chickpeas, lemon tahini.",
            price=14.25,
            image_url="/uploads/seed/hero-mediterranean.jpg",
            is_veg=True,
            is_available=True,
            is_popular=False,
            is_recommended=True,
            prep_mins=12,
        ),
        MenuItem(
            restaurant_id=r_olive.id,
            category_id=cat_objs["desserts-matcha"].id,
            name="Pistachio Tiramisu Jar",
            description="Espresso-soaked savoiardi layered with Sicilian pistachio mascarpone cream.",
            price=8.50,
            image_url="/uploads/seed/tiramisu-matcha.jpg",
            is_veg=True,
            is_available=True,
            is_popular=True,
            is_recommended=False,
            prep_mins=5,
        ),
        # Kuro Ramen & Sushi Bar
        MenuItem(
            restaurant_id=r_kuro.id,
            category_id=cat_objs["sushi-ramen"].id,
            name="Signature Tonkotsu & Salmon Nigiri Set",
            description="Rich 24-hour pork bone ramen with ajitama egg paired with 3 pieces of torched salmon nigiri.",
            price=22.00,
            image_url="/uploads/seed/sushi-ramen.jpg",
            is_veg=False,
            is_available=True,
            is_popular=True,
            is_recommended=True,
            prep_mins=20,
        ),
        MenuItem(
            restaurant_id=r_kuro.id,
            category_id=cat_objs["sushi-ramen"].id,
            name="Miso Shiitake Vegetable Ramen",
            description="Umami red miso broth, roasted king oyster mushrooms, bamboo shoots, corn, and nori.",
            price=16.00,
            image_url="/uploads/seed/sushi-ramen.jpg",
            is_veg=True,
            is_available=True,
            is_popular=False,
            is_recommended=True,
            prep_mins=16,
        ),
        MenuItem(
            restaurant_id=r_kuro.id,
            category_id=cat_objs["desserts-matcha"].id,
            name="Ceremonial Iced Uji Matcha",
            description="First-harvest Kyoto matcha whisked to order over oat milk and light cane syrup.",
            price=6.75,
            image_url="/uploads/seed/tiramisu-matcha.jpg",
            is_veg=True,
            is_available=True,
            is_popular=True,
            is_recommended=False,
            prep_mins=5,
        ),
        # Saffron Courtyard
        MenuItem(
            restaurant_id=r_saffron.id,
            category_id=cat_objs["indian-classics"].id,
            name="Old Delhi Butter Chicken Feast",
            description="Tandoor-roasted chicken tikka in velvety tomato fenugreek gravy with saffron rice & garlic naan.",
            price=18.50,
            image_url="/uploads/seed/butter-chicken.jpg",
            is_veg=False,
            is_available=True,
            is_popular=True,
            is_recommended=True,
            prep_mins=20,
        ),
        MenuItem(
            restaurant_id=r_saffron.id,
            category_id=cat_objs["tandoori-grill"].id,
            name="Charred Tandoori Paneer Tikka Platter",
            description="Smoky spiced cottage cheese skewers with charred peppers, pickled onions, and mint chutney.",
            price=15.50,
            image_url="/uploads/seed/paneer-tikka.jpg",
            is_veg=True,
            is_available=True,
            is_popular=True,
            is_recommended=True,
            prep_mins=18,
        ),
        MenuItem(
            restaurant_id=r_saffron.id,
            category_id=cat_objs["indian-classics"].id,
            name="Dal Makhani & Truffle Butter Naan",
            description="Overnight slow-simmered black lentils finished with cream, served with flaky garlic naan.",
            price=14.00,
            image_url="/uploads/seed/butter-chicken.jpg",
            is_veg=True,
            is_available=True,
            is_popular=False,
            is_recommended=True,
            prep_mins=15,
        ),
        # Hearth & Brioche Kitchen
        MenuItem(
            restaurant_id=r_hearth.id,
            category_id=cat_objs["gourmet-burgers"].id,
            name="Aged Cheddar Double Smash Burger",
            description="Two seared Angus patties, caramelized shallots, house pickles, brioche bun, and rosemary truffle fries.",
            price=17.25,
            image_url="/uploads/seed/smash-burger.jpg",
            is_veg=False,
            is_available=True,
            is_popular=True,
            is_recommended=True,
            prep_mins=15,
        ),
        MenuItem(
            restaurant_id=r_hearth.id,
            category_id=cat_objs["gourmet-burgers"].id,
            name="Crispy Portobello Brioche Burger",
            description="Panko-crusted portobello mushroom, smoked gouda, arugula, roasted garlic aioli & fries.",
            price=15.00,
            image_url="/uploads/seed/smash-burger.jpg",
            is_veg=True,
            is_available=True,
            is_popular=False,
            is_recommended=True,
            prep_mins=14,
        ),
        MenuItem(
            restaurant_id=r_hearth.id,
            category_id=cat_objs["wood-fired-pizza"].id,
            name="Burrata & Hot Honey Flatbread",
            description="Creamy burrata, crushed San Marzano tomatoes, basil, and Calabrian chili honey.",
            price=16.50,
            image_url="/uploads/seed/pizza-margherita.jpg",
            is_veg=True,
            is_available=True,
            is_popular=True,
            is_recommended=False,
            prep_mins=15,
        ),
    ]
    db.add_all(items)
    db.flush()

    # Coupons & Offers
    c1 = Coupon(
        code="DINE20",
        title="20% Off First Order",
        description="Get 20% off orders above $18 (up to $8 discount).",
        discount_type="percent",
        discount_value=20.0,
        min_order_amount=18.0,
        max_discount=8.0,
        usage_limit=500,
        used_count=12,
        is_active=True,
    )
    c2 = Coupon(
        code="FREEDEL5",
        title="$5 Flat Savings",
        description="Save $5 instantly on orders over $25.",
        discount_type="flat",
        discount_value=5.0,
        min_order_amount=25.0,
        usage_limit=300,
        used_count=7,
        is_active=True,
    )
    db.add_all([c1, c2])

    db.add_all([
        Offer(
            title="20% Off Artisanal Bowls & Wood-Fired Pizza",
            subtitle="Use code DINE20 at checkout on orders $18+ across participating kitchens.",
            badge_text="20% OFF",
            coupon_code="DINE20",
            restaurant_id=r_olive.id,
            image_url="/uploads/seed/hero-mediterranean.jpg",
            is_active=True,
        ),
        Offer(
            title="Flat $5 Off Dinner Combos",
            subtitle="Valid tonight on Ramen, Tandoori Platters, and Smash Burgers over $25.",
            badge_text="SAVE $5",
            coupon_code="FREEDEL5",
            restaurant_id=r_saffron.id,
            image_url="/uploads/seed/butter-chicken.jpg",
            is_active=True,
        ),
    ])

    # Historical & Active Orders for real analytics and tracking demos
    addr_snap1 = json.dumps({
        "label": "Home",
        "street": "742 Evergreen Terrace, Apt 4B",
        "city": "Downtown",
        "state": "CA",
        "postal_code": "94105",
    })
    addr_snap2 = json.dumps({
        "label": "Home",
        "street": "210 Valencia St",
        "city": "Midtown",
        "state": "CA",
        "postal_code": "94103",
    })

    # Order 1: Delivered 3 days ago (with review)
    o1 = Order(
        order_number="DF-261209-A1B2C3",
        customer_id=customer1.id,
        restaurant_id=r_olive.id,
        delivery_partner_id=dp1.id,
        address_snapshot=addr_snap1,
        status="delivered",
        subtotal=31.50,
        delivery_fee=2.49,
        tax_amount=1.58,
        discount_amount=0.0,
        total_amount=35.57,
        payment_method="online_test",
        payment_status="paid",
        placed_at=now - timedelta(days=3, hours=4),
        accepted_at=now - timedelta(days=3, hours=3, minutes=55),
        preparing_at=now - timedelta(days=3, hours=3, minutes=50),
        ready_at=now - timedelta(days=3, hours=3, minutes=35),
        picked_up_at=now - timedelta(days=3, hours=3, minutes=30),
        delivered_at=now - timedelta(days=3, hours=3, minutes=10),
    )
    # Order 2: Delivered 2 days ago (with review)
    o2 = Order(
        order_number="DF-261210-D4E5F6",
        customer_id=customer2.id,
        restaurant_id=r_kuro.id,
        delivery_partner_id=dp2.id,
        address_snapshot=addr_snap2,
        status="delivered",
        subtotal=28.75,
        delivery_fee=3.49,
        tax_amount=1.44,
        discount_amount=5.0,
        total_amount=28.68,
        coupon_code="FREEDEL5",
        payment_method="online_test",
        payment_status="paid",
        placed_at=now - timedelta(days=2, hours=2),
        accepted_at=now - timedelta(days=2, hours=1, minutes=55),
        preparing_at=now - timedelta(days=2, hours=1, minutes=48),
        ready_at=now - timedelta(days=2, hours=1, minutes=30),
        picked_up_at=now - timedelta(days=2, hours=1, minutes=22),
        delivered_at=now - timedelta(days=2, hours=1),
    )
    # Order 3: Delivered 1 day ago (Saffron Courtyard)
    o3 = Order(
        order_number="DF-261211-G7H8I9",
        customer_id=customer1.id,
        restaurant_id=r_saffron.id,
        delivery_partner_id=dp1.id,
        address_snapshot=addr_snap1,
        status="delivered",
        subtotal=34.00,
        delivery_fee=1.99,
        tax_amount=1.70,
        discount_amount=6.80,
        total_amount=30.89,
        coupon_code="DINE20",
        payment_method="cod",
        payment_status="paid",
        placed_at=now - timedelta(days=1, hours=5),
        accepted_at=now - timedelta(days=1, hours=4, minutes=54),
        preparing_at=now - timedelta(days=1, hours=4, minutes=45),
        ready_at=now - timedelta(days=1, hours=4, minutes=25),
        picked_up_at=now - timedelta(days=1, hours=4, minutes=18),
        delivered_at=now - timedelta(days=1, hours=3, minutes=55),
    )
    # Order 4: Delivered today (Hearth & Brioche)
    o4 = Order(
        order_number="DF-261212-J1K2L3",
        customer_id=customer2.id,
        restaurant_id=r_hearth.id,
        delivery_partner_id=dp2.id,
        address_snapshot=addr_snap2,
        status="delivered",
        subtotal=33.75,
        delivery_fee=2.99,
        tax_amount=1.69,
        discount_amount=0.0,
        total_amount=38.43,
        payment_method="online_test",
        payment_status="paid",
        placed_at=now - timedelta(hours=3),
        accepted_at=now - timedelta(hours=2, minutes=55),
        preparing_at=now - timedelta(hours=2, minutes=48),
        ready_at=now - timedelta(hours=2, minutes=30),
        picked_up_at=now - timedelta(hours=2, minutes=25),
        delivered_at=now - timedelta(hours=2, minutes=5),
    )
    # Order 5: Active order out_for_delivery for customer1 & driver1
    o5 = Order(
        order_number="DF-261212-LIVE01",
        customer_id=customer1.id,
        restaurant_id=r_olive.id,
        delivery_partner_id=dp1.id,
        address_snapshot=addr_snap1,
        status="out_for_delivery",
        subtotal=23.50,
        delivery_fee=2.49,
        tax_amount=1.18,
        discount_amount=0.0,
        total_amount=27.17,
        payment_method="online_test",
        payment_status="paid",
        placed_at=now - timedelta(minutes=28),
        accepted_at=now - timedelta(minutes=25),
        preparing_at=now - timedelta(minutes=20),
        ready_at=now - timedelta(minutes=10),
        picked_up_at=now - timedelta(minutes=6),
    )
    # Order 6: Incoming placed order for Olive & Fig owner dashboard
    o6 = Order(
        order_number="DF-261212-NEW002",
        customer_id=customer2.id,
        restaurant_id=r_olive.id,
        address_snapshot=addr_snap2,
        status="placed",
        subtotal=16.50,
        delivery_fee=2.49,
        tax_amount=0.83,
        discount_amount=0.0,
        total_amount=19.82,
        special_instructions="Extra lemon wedge on the side please.",
        payment_method="cod",
        payment_status="pending",
        placed_at=now - timedelta(minutes=4),
    )

    db.add_all([o1, o2, o3, o4, o5, o6])
    db.flush()

    db.add_all([
        OrderItem(order_id=o1.id, menu_item_id=items[0].id, item_name_snapshot=items[0].name, item_price_snapshot=items[0].price, is_veg_snapshot=items[0].is_veg, quantity=1, line_total=16.50),
        OrderItem(order_id=o1.id, menu_item_id=items[1].id, item_name_snapshot=items[1].name, item_price_snapshot=items[1].price, is_veg_snapshot=items[1].is_veg, quantity=1, line_total=15.00),
        OrderItem(order_id=o2.id, menu_item_id=items[4].id, item_name_snapshot=items[4].name, item_price_snapshot=items[4].price, is_veg_snapshot=items[4].is_veg, quantity=1, line_total=22.00),
        OrderItem(order_id=o2.id, menu_item_id=items[6].id, item_name_snapshot=items[6].name, item_price_snapshot=items[6].price, is_veg_snapshot=items[6].is_veg, quantity=1, line_total=6.75),
        OrderItem(order_id=o3.id, menu_item_id=items[7].id, item_name_snapshot=items[7].name, item_price_snapshot=items[7].price, is_veg_snapshot=items[7].is_veg, quantity=1, line_total=18.50),
        OrderItem(order_id=o3.id, menu_item_id=items[8].id, item_name_snapshot=items[8].name, item_price_snapshot=items[8].price, is_veg_snapshot=items[8].is_veg, quantity=1, line_total=15.50),
        OrderItem(order_id=o4.id, menu_item_id=items[10].id, item_name_snapshot=items[10].name, item_price_snapshot=items[10].price, is_veg_snapshot=items[10].is_veg, quantity=1, line_total=17.25),
        OrderItem(order_id=o4.id, menu_item_id=items[12].id, item_name_snapshot=items[12].name, item_price_snapshot=items[12].price, is_veg_snapshot=items[12].is_veg, quantity=1, line_total=16.50),
        OrderItem(order_id=o5.id, menu_item_id=items[1].id, item_name_snapshot=items[1].name, item_price_snapshot=items[1].price, is_veg_snapshot=items[1].is_veg, quantity=1, line_total=15.00),
        OrderItem(order_id=o5.id, menu_item_id=items[3].id, item_name_snapshot=items[3].name, item_price_snapshot=items[3].price, is_veg_snapshot=items[3].is_veg, quantity=1, line_total=8.50),
        OrderItem(order_id=o6.id, menu_item_id=items[0].id, item_name_snapshot=items[0].name, item_price_snapshot=items[0].price, is_veg_snapshot=items[0].is_veg, quantity=1, line_total=16.50),
    ])

    db.add_all([
        Payment(order_id=o1.id, user_id=customer1.id, provider="test_mode", amount=35.57, status="succeeded", transaction_ref="DF-SEED-9001"),
        Payment(order_id=o2.id, user_id=customer2.id, provider="test_mode", amount=28.68, status="succeeded", transaction_ref="DF-SEED-9002"),
        Payment(order_id=o3.id, user_id=customer1.id, provider="cod", amount=30.89, status="succeeded", transaction_ref="DF-SEED-9003"),
        Payment(order_id=o4.id, user_id=customer2.id, provider="test_mode", amount=38.43, status="succeeded", transaction_ref="DF-SEED-9004"),
        Payment(order_id=o5.id, user_id=customer1.id, provider="test_mode", amount=27.17, status="succeeded", transaction_ref="DF-SEED-9005"),
        Payment(order_id=o6.id, user_id=customer2.id, provider="cod", amount=19.82, status="pending", transaction_ref="DF-SEED-9006"),
    ])

    db.add_all([
        DeliveryAssignment(order_id=o1.id, delivery_partner_id=dp1.id, status="delivered", picked_up_at=o1.picked_up_at, delivered_at=o1.delivered_at),
        DeliveryAssignment(order_id=o2.id, delivery_partner_id=dp2.id, status="delivered", picked_up_at=o2.picked_up_at, delivered_at=o2.delivered_at),
        DeliveryAssignment(order_id=o3.id, delivery_partner_id=dp1.id, status="delivered", picked_up_at=o3.picked_up_at, delivered_at=o3.delivered_at),
        DeliveryAssignment(order_id=o4.id, delivery_partner_id=dp2.id, status="delivered", picked_up_at=o4.picked_up_at, delivered_at=o4.delivered_at),
        DeliveryAssignment(order_id=o5.id, delivery_partner_id=dp1.id, status="in_transit", picked_up_at=o5.picked_up_at),
    ])

    # Verified Customer Reviews
    db.add_all([
        Review(
            order_id=o1.id,
            customer_id=customer1.id,
            restaurant_id=r_olive.id,
            food_rating=5,
            restaurant_rating=5,
            comment="The herb chicken bowl arrived warm and fresh, and the wood-fired margherita crust was spot on.",
            is_visible=True,
        ),
        Review(
            order_id=o2.id,
            customer_id=customer2.id,
            restaurant_id=r_kuro.id,
            food_rating=5,
            restaurant_rating=5,
            comment="Broth was packaged separately so the noodles stayed springy. Best ramen delivery in town.",
            is_visible=True,
        ),
        Review(
            order_id=o3.id,
            customer_id=customer1.id,
            restaurant_id=r_saffron.id,
            food_rating=5,
            restaurant_rating=4,
            comment="Paneer tikka had genuine charcoal aroma and the garlic naan stayed soft.",
            is_visible=True,
        ),
        Review(
            order_id=o4.id,
            customer_id=customer2.id,
            restaurant_id=r_hearth.id,
            food_rating=4,
            restaurant_rating=5,
            comment="Crispy smash edges on the burger and generous rosemary truffle fries!",
            is_visible=True,
        ),
    ])

    # Notifications
    db.add_all([
        Notification(
            user_id=customer1.id,
            title="Out for Delivery",
            message=f"Marcus Cole is on the way with order {o5.order_number}.",
            type="delivery",
            reference_id=str(o5.id),
            is_read=False,
        ),
        Notification(
            user_id=owner1.id,
            title="New Order Received",
            message=f"Incoming order {o6.order_number} ($19.82) waiting for acceptance.",
            type="order",
            reference_id=str(o6.id),
            is_read=False,
        ),
        Notification(
            user_id=admin.id,
            title="Restaurant Pending Approval",
            message="Verde Matcha & Tartine applied to join DineFlow.",
            type="account",
            reference_id=str(r_pending.id),
            is_read=False,
        ),
    ])

    # Platform Settings & Activity Logs
    db.add_all([
        PlatformSetting(key="platform_fee_percent", value="12", description="Commission percentage on restaurant orders"),
        PlatformSetting(key="default_tax_rate", value="5", description="Applicable tax percentage at checkout"),
        PlatformSetting(key="support_email", value="support@dineflow.app", description="Customer & partner support email"),
    ])

    db.add_all([
        ActivityLog(actor_id=admin.id, action="platform.seeded", entity_type="system", entity_id="1", details="Initial DineFlow demo ecosystem seeded"),
        ActivityLog(actor_id=customer1.id, action="order.placed", entity_type="order", entity_id=str(o5.id), details=o5.order_number),
        ActivityLog(actor_id=owner1.id, action="order.ready_for_pickup", entity_type="order", entity_id=str(o5.id), details=o5.order_number),
    ])

    db.commit()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    try:
        seed_database(session)
        print("DineFlow database seeded successfully.")
    finally:
        session.close()
