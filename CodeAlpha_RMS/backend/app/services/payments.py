import json
import uuid
from dataclasses import dataclass
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.models import Order, Payment


@dataclass
class PaymentResult:
    provider: str
    status: str
    order_payment_status: str
    transaction_ref: str
    failure_reason: Optional[str] = None
    is_test_mode: bool = True


def get_payment_gateway_status() -> dict:
    return {
        "live_configured": settings.is_live_payment_configured,
        "active_provider": (
            "stripe"
            if settings.STRIPE_SECRET_KEY
            else "razorpay"
            if settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET
            else "test_mode"
        ),
        "supported_methods": [
            {
                "id": "cod",
                "label": "Cash on Delivery",
                "description": "Pay in cash when your order arrives at your doorstep.",
                "is_test_mode": False,
            },
            {
                "id": "online_test",
                "label": "Online Payment (Development Test Mode)"
                if not settings.is_live_payment_configured
                else "Online Card / UPI Payment",
                "description": (
                    "Simulated gateway for academic & QA testing. No real charge is made."
                    if not settings.is_live_payment_configured
                    else "Secured live payment gateway."
                ),
                "is_test_mode": not settings.is_live_payment_configured,
            },
        ],
    }


def process_order_payment(
    db: Session,
    order: Order,
    user_id: int,
    payment_method: str,
    simulate_failure: bool = False,
) -> PaymentResult:
    tx_ref = f"DF-{uuid.uuid4().hex[:12].upper()}"

    if payment_method == "cod":
        payment = Payment(
            order_id=order.id,
            user_id=user_id,
            provider="cod",
            amount=order.total_amount,
            currency="USD",
            status="pending",
            transaction_ref=tx_ref,
            metadata_json=json.dumps({"mode": "cash_on_delivery"}),
        )
        db.add(payment)
        return PaymentResult(
            provider="cod",
            status="pending",
            order_payment_status="pending",
            transaction_ref=tx_ref,
            is_test_mode=False,
        )

    if payment_method in ("stripe", "razorpay") and not settings.is_live_payment_configured:
        # Never pretend a real gateway processed payment without credentials
        raise ValueError(
            f"{payment_method.title()} credentials are not configured on the server. "
            "Use 'online_test' (Development Test Mode) or Cash on Delivery."
        )

    provider = (
        payment_method
        if settings.is_live_payment_configured and payment_method in ("stripe", "razorpay")
        else "test_mode"
    )

    if simulate_failure:
        reason = "Test payment declined by simulated gateway (user-selected failure test)."
        payment = Payment(
            order_id=order.id,
            user_id=user_id,
            provider=provider,
            amount=order.total_amount,
            currency="USD",
            status="failed",
            transaction_ref=tx_ref,
            failure_reason=reason,
            metadata_json=json.dumps({"test_mode": True, "simulated_failure": True}),
        )
        db.add(payment)
        return PaymentResult(
            provider=provider,
            status="failed",
            order_payment_status="failed",
            transaction_ref=tx_ref,
            failure_reason=reason,
            is_test_mode=(provider == "test_mode"),
        )

    payment = Payment(
        order_id=order.id,
        user_id=user_id,
        provider=provider,
        amount=order.total_amount,
        currency="USD",
        status="succeeded",
        transaction_ref=tx_ref,
        metadata_json=json.dumps({"test_mode": provider == "test_mode"}),
    )
    db.add(payment)
    return PaymentResult(
        provider=provider,
        status="succeeded",
        order_payment_status="paid",
        transaction_ref=tx_ref,
        is_test_mode=(provider == "test_mode"),
    )


def mark_order_refunded(db: Session, order: Order) -> None:
    if order.payment_status == "paid":
        order.payment_status = "refunded"
        for p in order.payments:
            if p.status == "succeeded":
                p.status = "refunded"
