from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..database import get_db
from ..models.produce import Produce
from ..models.farmer import Farmer
from ..models.user import User
from ..schemas.produce import ProduceCreate, ProduceUpdate, ProduceOut
from ..routers.auth import get_current_user
from ..routers.notifications import create_notification

router = APIRouter(prefix="/produce", tags=["produce"])


@router.get("/my", response_model=List[ProduceOut])
async def my_produce_listings(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Farmer role required")
    result = await db.execute(
        select(Produce)
        .where(Produce.owner_user_id == current_user.id)
        .order_by(Produce.listed_at.desc())
    )
    return result.scalars().all()


@router.get("", response_model=List[ProduceOut])
async def list_produce(
    category: Optional[str] = Query(None),
    location: Optional[str] = Query(None),
    grade:    Optional[str] = Query(None),
    q:        Optional[str] = Query(None),
    sort:     Optional[str] = Query("newest"),
    limit:    int           = Query(50, ge=1, le=200),
    skip:     int           = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    """Public endpoint — returns all active listings (visible to everyone including retailers)."""
    stmt = select(Produce).where(Produce.is_active == True)

    if category and category != "all":
        stmt = stmt.where(Produce.category == category)
    if location and location != "all":
        stmt = stmt.where(Produce.location == location)
    if grade and grade != "all":
        stmt = stmt.where(Produce.grade == grade)
    if q:
        like = f"%{q.lower()}%"
        stmt = stmt.where(
            Produce.name_en.ilike(like) |
            Produce.name_hi.ilike(like) |
            Produce.location.ilike(like)
        )

    if sort == "price_low":
        stmt = stmt.order_by(Produce.price.asc())
    elif sort == "price_high":
        stmt = stmt.order_by(Produce.price.desc())
    elif sort == "grade":
        stmt = stmt.order_by(Produce.grade.asc())
    else:
        stmt = stmt.order_by(Produce.listed_at.desc())

    result = await db.execute(stmt.offset(skip).limit(limit))
    return result.scalars().all()


@router.get("/{produce_id}", response_model=ProduceOut)
async def get_produce(produce_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Produce).where(Produce.id == produce_id))
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Produce listing not found")
    return item


@router.post("", response_model=ProduceOut, status_code=status.HTTP_201_CREATED)
async def create_produce(
    payload: ProduceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmer accounts can create listings")
    data = payload.model_dump()
    data["owner_user_id"] = current_user.id
    if data.get("farmer_id"):
        farmer_result = await db.execute(
            select(Farmer).where(Farmer.id == data["farmer_id"], Farmer.user_id == current_user.id)
        )
        if not farmer_result.scalar_one_or_none():
            raise HTTPException(status_code=403, detail="Farmer profile does not belong to this account")

    item = Produce(**data)
    db.add(item)
    await db.flush()
    await db.refresh(item)

    # Notify all admins that a new listing was created
    try:
        admin_result = await db.execute(
            select(User).where(User.role == "admin", User.is_active == True)
        )
        admins = admin_result.scalars().all()
        farmer_name = "A farmer"
        if data.get("farmer_id"):
            fr = await db.execute(select(Farmer).where(Farmer.id == data["farmer_id"]))
            fr_obj = fr.scalar_one_or_none()
            if fr_obj:
                farmer_name = fr_obj.name
        for admin in admins:
            await create_notification(
                db, admin.id,
                title="New Produce Listed",
                message=f"{farmer_name} listed {item.name_en} ({item.grade} grade, ₹{item.price}) from {item.location}.",
                type="produce",
                related_id=str(item.id),
            )
    except Exception:
        pass

    return item


@router.put("/{produce_id}", response_model=ProduceOut)
async def update_produce(
    produce_id: UUID,
    payload: ProduceUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Produce).where(Produce.id == produce_id))
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Produce listing not found")
    if current_user.role != "admin" and item.owner_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You may only update your own listing")
    if current_user.role not in ("farmer", "admin"):
        raise HTTPException(status_code=403, detail="Farmer role required")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, field, value)
    await db.flush()
    await db.refresh(item)
    return item


@router.delete("/{produce_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_produce(
    produce_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Produce).where(Produce.id == produce_id))
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Produce listing not found")
    if current_user.role != "admin" and item.owner_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You may only deactivate your own listing")
    if current_user.role not in ("farmer", "admin"):
        raise HTTPException(status_code=403, detail="Farmer role required")
    item.is_active = False
    await db.flush()
