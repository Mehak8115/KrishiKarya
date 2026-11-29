from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..database import get_db
from ..models.retailer import Retailer
from ..models.user import User
from ..schemas.retailer import (
    RetailerCreate,
    RetailerUpdate,
    RetailerOut,
)
from .auth import get_current_user


router = APIRouter(prefix="/retailers", tags=["retailers"])


def check_retailer_role(user: User):
    if user.role != "retailer":
        raise HTTPException(
            status_code=403,
            detail="Retailer account required"
        )


@router.get("/my", response_model=RetailerOut)
async def get_my_retailer_profile(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    check_retailer_role(current_user)
    print("GET RETAILER USER ID:", current_user.id)
    result = await db.execute(
        select(Retailer).where(
            Retailer.user_id == current_user.id
        )
    )

    retailer = result.scalar_one_or_none()

    if not retailer:
        raise HTTPException(
            status_code=404,
            detail="No retailer profile found"
        )

    return retailer


@router.post(
    "",
    response_model=RetailerOut,
    status_code=status.HTTP_201_CREATED
)
async def create_retailer_profile(
    payload: RetailerCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    check_retailer_role(current_user)
    print("POST RETAILER USER ID:", current_user.id)

    existing_profile = await db.execute(
        select(Retailer).where(
            Retailer.user_id == current_user.id
        )
    )

    if existing_profile.scalar_one_or_none():
        raise HTTPException(
            status_code=409,
            detail="Retailer profile already exists"
        )

    existing_phone = await db.execute(
        select(Retailer).where(
            Retailer.phone == payload.phone
        )
    )

    if existing_phone.scalar_one_or_none():
        raise HTTPException(
            status_code=400,
            detail="Phone number already registered"
        )

    retailer = Retailer(
        **payload.model_dump(),
        user_id=current_user.id,
    )

    db.add(retailer)
    await db.flush()
    await db.refresh(retailer)

    return retailer


@router.put("/my", response_model=RetailerOut)
async def update_my_retailer_profile(
    payload: RetailerUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    check_retailer_role(current_user)

    result = await db.execute(
        select(Retailer).where(
            Retailer.user_id == current_user.id
        )
    )

    retailer = result.scalar_one_or_none()

    if not retailer:
        raise HTTPException(
            status_code=404,
            detail="No retailer profile found"
        )

    changes = payload.model_dump(exclude_unset=True)

    if "phone" in changes:
        existing_phone = await db.execute(
            select(Retailer).where(
                Retailer.phone == changes["phone"],
                Retailer.user_id != current_user.id
            )
        )

        if existing_phone.scalar_one_or_none():
            raise HTTPException(
                status_code=400,
                detail="Phone number already registered"
            )

    for field, value in changes.items():
        setattr(retailer, field, value)

    await db.flush()
    await db.refresh(retailer)

    return retailer