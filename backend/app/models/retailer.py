import uuid
from datetime import datetime

from sqlalchemy import (
    Column, String, DateTime, Float, ForeignKey
)
from sqlalchemy.dialects.postgresql import UUID

from ..database import Base


class Retailer(Base):
    __tablename__ = "retailers"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    business_name = Column(String(255), nullable=False)
    phone = Column(String(20), nullable=False, unique=True)
    location = Column(String(255), nullable=False)
    state = Column(String(100), nullable=False)

    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True
    )

    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    joined_at = Column(DateTime, default=datetime.utcnow)