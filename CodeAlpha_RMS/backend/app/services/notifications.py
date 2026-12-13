from typing import Optional
from sqlalchemy.orm import Session

from app.models.models import ActivityLog, Notification


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notif_type: str = "order",
    reference_id: Optional[str] = None,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        type=notif_type,
        reference_id=reference_id,
    )
    db.add(notif)
    return notif


def log_activity(
    db: Session,
    actor_id: Optional[int],
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    details: Optional[str] = None,
) -> ActivityLog:
    entry = ActivityLog(
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
    )
    db.add(entry)
    return entry
