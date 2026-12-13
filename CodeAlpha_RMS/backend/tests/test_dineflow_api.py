import io
import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

# Point test uploads to temp dir
_TMP_DIR = tempfile.mkdtemp(prefix="dineflow_test_")
os.environ["UPLOAD_DIR"] = _TMP_DIR
os.environ["ENVIRONMENT"] = "development"

from app.db.session import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.seed import seed_database  # noqa: E402

TEST_DB_PATH = Path(_TMP_DIR) / "test_dineflow.db"
TEST_ENGINE = create_engine(f"sqlite:///{TEST_DB_PATH.as_posix()}", connect_args={"check_same_thread": False})


@event.listens_for(TEST_ENGINE, "connect")
def _fk_pragma(dbapi_conn, _):
    cur = dbapi_conn.cursor()
    cur.execute("PRAGMA foreign_keys=ON")
    cur.close()


TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=TEST_ENGINE)


@pytest.fixture(scope="module")
def client():
    Base.metadata.create_all(bind=TEST_ENGINE)
    db = TestingSessionLocal()
    seed_database(db)
    db.close()

    def _override_get_db():
        s = TestingSessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def _login(client: TestClient, email: str, password: str = "DineFlow@2026") -> dict:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_public_discovery(client: TestClient):
    r = client.get("/api/v1/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    r_rest = client.get("/api/v1/restaurants?dietary=veg&sort_by=rating")
    assert r_rest.status_code == 200
    rests = r_rest.json()
    assert len(rests) >= 4
    assert all(item["status"] == "approved" for item in rests)

    r_detail = client.get("/api/v1/restaurants/olive-and-fig-bistro")
    assert r_detail.status_code == 200
    assert len(r_detail.json()["menu_items"]) >= 3


def test_auth_registration_and_password_reset(client: TestClient):
    r_bad = client.post("/api/v1/auth/login", json={"email": "customer@dineflow.app", "password": "wrong"})
    assert r_bad.status_code == 401

    r_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test Diner",
            "email": "test.diner@dineflow.app",
            "phone": "+1 555-9999",
            "password": "Password123",
            "role": "customer",
        },
    )
    assert r_reg.status_code == 201
    assert r_reg.json()["user"]["role"] == "customer"

    r_forgot = client.post("/api/v1/auth/forgot-password", json={"email": "test.diner@dineflow.app"})
    assert r_forgot.status_code == 200
    token = r_forgot.json()["dev_reset_token"]

    r_reset = client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "NewPassword123"})
    assert r_reset.status_code == 200

    r_login_new = client.post(
        "/api/v1/auth/login",
        json={"email": "test.diner@dineflow.app", "password": "NewPassword123"},
    )
    assert r_login_new.status_code == 200


def test_cart_conflict_checkout_lifecycle_and_review(client: TestClient):
    cust_headers = _login(client, "customer@dineflow.app")
    owner_headers = _login(client, "owner@dineflow.app")
    delivery_headers = _login(client, "delivery@dineflow.app")

    # Get Olive & Fig and Kuro menus
    olive_menu = client.get("/api/v1/restaurants/olive-and-fig-bistro").json()["menu_items"]
    kuro_menu = client.get("/api/v1/restaurants/kuro-ramen-sushi").json()["menu_items"]

    # Add item from Olive & Fig
    r1 = client.post("/api/v1/cart/items", json={"menu_item_id": olive_menu[0]["id"], "quantity": 2}, headers=cust_headers)
    assert r1.status_code == 200
    assert r1.json()["item_count"] == 2

    # Adding from Kuro without replace_cart must return 409 Conflict
    r_conflict = client.post("/api/v1/cart/items", json={"menu_item_id": kuro_menu[0]["id"], "quantity": 1}, headers=cust_headers)
    assert r_conflict.status_code == 409

    # Validate coupon DINE20
    r_cp = client.post("/api/v1/cart/validate-coupon", json={"code": "DINE20", "subtotal": 33.0}, headers=cust_headers)
    assert r_cp.status_code == 200
    assert r_cp.json()["discount_amount"] > 0

    # Test simulated payment failure handling (402 Payment Required)
    addrs = client.get("/api/v1/auth/addresses", headers=cust_headers).json()
    r_fail = client.post(
        "/api/v1/orders/checkout",
        json={
            "address_id": addrs[0]["id"],
            "payment_method": "online_test",
            "simulate_payment_failure": True,
        },
        headers=cust_headers,
    )
    assert r_fail.status_code == 402

    # Successful checkout
    r_ok = client.post(
        "/api/v1/orders/checkout",
        json={
            "address_id": addrs[0]["id"],
            "payment_method": "online_test",
            "coupon_code": "DINE20",
        },
        headers=cust_headers,
    )
    assert r_ok.status_code == 201, r_ok.text
    order = r_ok.json()
    order_id = order["id"]
    assert order["status"] == "placed"
    assert order["payment_status"] == "paid"

    # Owner transitions: accepted -> preparing -> ready_for_pickup
    last_order_data = None
    for st in ("accepted", "preparing", "ready_for_pickup"):
        r_st = client.patch(f"/api/v1/owner/orders/{order_id}/status", json={"status": st}, headers=owner_headers)
        assert r_st.status_code == 200, r_st.text
        last_order_data = r_st.json()
        assert last_order_data["status"] == st

    # Verify assigned partner can pick up & deliver, while another partner gets 403
    assigned_id = last_order_data["delivery_partner_id"]
    assigned_email = "nadia.delivery@dineflow.app" if assigned_id == 2 else "delivery@dineflow.app"
    other_email = "delivery@dineflow.app" if assigned_id == 2 else "nadia.delivery@dineflow.app"
    assigned_headers = _login(client, assigned_email)
    other_headers = _login(client, other_email)

    assert client.post(f"/api/v1/delivery/orders/{order_id}/pickup", headers=other_headers).status_code == 403

    r_pick = client.post(f"/api/v1/delivery/orders/{order_id}/pickup", headers=assigned_headers)
    assert r_pick.status_code == 200
    assert r_pick.json()["status"] == "out_for_delivery"

    r_del = client.post(f"/api/v1/delivery/orders/{order_id}/deliver", headers=assigned_headers)
    assert r_del.status_code == 200
    assert r_del.json()["status"] == "delivered"

    # Customer submits verified review
    r_rev = client.post(
        "/api/v1/reviews",
        json={"order_id": order_id, "food_rating": 5, "restaurant_rating": 5, "comment": "Fantastic test meal!"},
        headers=cust_headers,
    )
    assert r_rev.status_code == 201


def test_rbac_owner_menu_crud_upload_and_admin_controls(client: TestClient):
    cust_headers = _login(client, "customer@dineflow.app")
    owner_headers = _login(client, "owner@dineflow.app")
    admin_headers = _login(client, "admin@dineflow.app")

    # Customer cannot access owner or admin endpoints
    assert client.get("/api/v1/owner/orders", headers=cust_headers).status_code == 403
    assert client.get("/api/v1/admin/overview", headers=cust_headers).status_code == 403

    # Upload validation: reject text file, accept PNG
    r_bad_up = client.post(
        "/api/v1/uploads/image",
        files={"file": ("evil.txt", b"hello", "text/plain")},
        headers=owner_headers,
    )
    assert r_bad_up.status_code == 400

    img_buf = io.BytesIO()
    Image.new("RGB", (32, 32), color=(24, 61, 53)).save(img_buf, format="PNG")
    img_buf.seek(0)
    r_good_up = client.post(
        "/api/v1/uploads/image",
        files={"file": ("dish.png", img_buf.getvalue(), "image/png")},
        headers=owner_headers,
    )
    assert r_good_up.status_code == 200
    assert r_good_up.json()["url"].startswith("/uploads/")

    # Owner Menu CRUD
    r_create = client.post(
        "/api/v1/owner/menu",
        json={"name": "Herb Focaccia", "description": "Warm rosemary bread", "price": 9.5, "is_veg": True},
        headers=owner_headers,
    )
    assert r_create.status_code == 201
    dish_id = r_create.json()["id"]

    r_upd = client.put(f"/api/v1/owner/menu/{dish_id}", json={"price": 10.5}, headers=owner_headers)
    assert r_upd.status_code == 200
    assert r_upd.json()["price"] == 10.5

    r_del = client.delete(f"/api/v1/owner/menu/{dish_id}", headers=owner_headers)
    assert r_del.status_code == 200

    # Admin approves pending restaurant & exports CSV
    pending = client.get("/api/v1/admin/restaurants?status=pending", headers=admin_headers).json()
    assert len(pending) >= 1
    r_app = client.patch(
        f"/api/v1/admin/restaurants/{pending[0]['id']}/status",
        json={"status": "approved"},
        headers=admin_headers,
    )
    assert r_app.status_code == 200
    assert r_app.json()["status"] == "approved"

    r_csv = client.get("/api/v1/admin/reports/orders.csv", headers=admin_headers)
    assert r_csv.status_code == 200
    assert "Order Number" in r_csv.text
