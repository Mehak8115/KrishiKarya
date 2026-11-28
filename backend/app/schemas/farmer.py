from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Optional


class FarmerCreate(BaseModel):
    name: str
    phone: str
    location: str
    state: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class FarmerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    state: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class FarmerOut(BaseModel):
    id: UUID
    name: str
    phone: str
    location: str
    state: str
    verified: bool
    joined_at: datetime
    latitude: Optional[float] = None
    longitude: Optional[float] = None

    model_config = {"from_attributes": True}
