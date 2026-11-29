from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Optional


class RetailerCreate(BaseModel):
    business_name: str
    phone: str
    location: str
    state: str

    latitude: Optional[float] = None
    longitude: Optional[float] = None


class RetailerUpdate(BaseModel):
    business_name: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    state: Optional[str] = None

    latitude: Optional[float] = None
    longitude: Optional[float] = None


class RetailerOut(BaseModel):
    id: UUID
    business_name: str
    phone: str
    location: str
    state: str
    user_id: UUID
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    joined_at: datetime

    model_config = {"from_attributes": True}