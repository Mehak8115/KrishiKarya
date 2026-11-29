from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text

from ..database import get_db
from ..models.farmer import Farmer
from ..models.user import User
from .auth import get_current_user
from ..schemas.farmer import FarmerCreate, FarmerOut, FarmerUpdate

router = APIRouter(prefix="/farmers", tags=["farmers"])


@router.get("", response_model=List[FarmerOut])
async def list_farmers(
    limit: int = 50,
    skip: int = 0,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Farmer).order_by(Farmer.joined_at.desc())
    if current_user.role == "farmer":
        stmt = stmt.where(Farmer.user_id == current_user.id)
    elif current_user.role not in ("retailer", "admin"):
        raise HTTPException(status_code=403, detail="Not authorized to view farmer profiles")
    result = await db.execute(stmt.offset(skip).limit(limit))
    return result.scalars().all()


@router.get("/my", response_model=FarmerOut)
async def get_my_farmer_profile(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return the current user's farmer profile (or 404 if none created yet)."""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Farmer role required")
    result = await db.execute(select(Farmer).where(Farmer.user_id == current_user.id))
    farmer = result.scalar_one_or_none()
    if not farmer:
        raise HTTPException(status_code=404, detail="No farmer profile yet")
    return farmer


@router.get("/{farmer_id}", response_model=FarmerOut)
async def get_farmer(
    farmer_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Farmer).where(Farmer.id == farmer_id))
    farmer = result.scalar_one_or_none()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    if current_user.role == "farmer" and farmer.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You may only view your own farmer profile")
    if current_user.role not in ("farmer", "retailer", "admin"):
        raise HTTPException(status_code=403, detail="Not authorized to view this farmer profile")
    return farmer


@router.post("", response_model=FarmerOut, status_code=status.HTTP_201_CREATED)
async def create_farmer(
    payload: FarmerCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmer accounts can create a farmer profile")
    existing = await db.execute(select(Farmer).where(Farmer.phone == payload.phone))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="A farmer with this phone number already exists")
    existing_profile = await db.execute(select(Farmer).where(Farmer.user_id == current_user.id))
    if existing_profile.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="This account already has a farmer profile")
    farmer = Farmer(**payload.model_dump(), user_id=current_user.id)
    db.add(farmer)
    await db.flush()
    await db.refresh(farmer)
    return farmer


@router.put("/my", response_model=FarmerOut)
async def update_my_farmer_profile(
    payload: FarmerUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update the current farmer's profile (name, location, phone, coordinates)."""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Farmer role required")
    result = await db.execute(select(Farmer).where(Farmer.user_id == current_user.id))
    farmer = result.scalar_one_or_none()
    if not farmer:
        raise HTTPException(status_code=404, detail="No farmer profile found — create one first")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(farmer, field, value)
    # Ensure lat/lng columns exist (added via ALTER in create_tables)
    await db.flush()
    await db.refresh(farmer)
    return farmer


@router.get("/{farmer_id}/location")
async def get_farmer_location(
    farmer_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return farmer coordinates (for route map). Visible to retailer and admin."""
    if current_user.role not in ("retailer", "admin", "farmer"):
        raise HTTPException(status_code=403, detail="Not authorized")
    result = await db.execute(select(Farmer).where(Farmer.id == farmer_id))
    farmer = result.scalar_one_or_none()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    return {
        "farmer_id": str(farmer.id),
        "name": farmer.name,
        "location": farmer.location,
        "state": farmer.state,
        "latitude": farmer.latitude,
        "longitude": farmer.longitude,
    }
