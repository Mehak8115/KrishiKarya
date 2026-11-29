from decimal import Decimal
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..database import get_db
from ..models.farmer import Farmer
from ..models.order import Order, OrderItem
from ..models.produce import Produce
from ..models.user import User
from ..routers.auth import get_current_user
from ..routers.notifications import create_notification
from ..schemas.order import OrderCreate, OrderOut, OrderStatusUpdate

router = APIRouter(prefix="/orders", tags=["orders"])


async def _farmer_owns_order(order_id: UUID, user_id: UUID, db: AsyncSession) -> bool:
    result = await db.execute(
        select(OrderItem.id)
        .join(Produce, Produce.id == OrderItem.produce_id)
        .where(OrderItem.order_id == order_id, Produce.owner_user_id == user_id)
        .limit(1)
    )
    return result.scalar_one_or_none() is not None


async def _order_query(db: AsyncSession, user: User):
    stmt = select(Order).options(selectinload(Order.items))
    if user.role == "admin":
        return stmt
    if user.role == "retailer":
        return stmt.where(Order.buyer_id == user.id)
    if user.role == "farmer":
        return (
            stmt.join(OrderItem)
            .join(Produce, Produce.id == OrderItem.produce_id)
            .where(Produce.owner_user_id == user.id)
            .distinct()
        )
    raise HTTPException(status_code=403, detail="Unsupported user role")
async def _add_farmer_locations(order: Order, db: AsyncSession):
    produce_ids = [
        item.produce_id
        for item in order.items
        if item.produce_id
    ]

    farmers_by_id = {}

    if produce_ids:
        result = await db.execute(
            select(Produce).where(Produce.id.in_(produce_ids))
        )
        produce_rows = result.scalars().all()

        farmer_ids = {
            p.farmer_id for p in produce_rows if p.farmer_id
        }
        owner_ids = {
            p.owner_user_id for p in produce_rows if p.owner_user_id
        }

        conditions = []
        if farmer_ids:
            conditions.append(Farmer.id.in_(farmer_ids))
        if owner_ids:
            conditions.append(Farmer.user_id.in_(owner_ids))

        if conditions:
            result = await db.execute(
                select(Farmer).where(or_(*conditions))
            )
            farmers = result.scalars().all()

            for farmer in farmers:
                farmers_by_id[str(farmer.id)] = farmer

            farmers_by_user = {
                str(f.user_id): f for f in farmers if f.user_id
            }

            locations = []
            seen = set()

            for produce in produce_rows:
                farmer = None

                if produce.farmer_id:
                    farmer = farmers_by_id.get(str(produce.farmer_id))

                if not farmer and produce.owner_user_id:
                    farmer = farmers_by_user.get(str(produce.owner_user_id))

                if farmer and str(farmer.id) not in seen:
                    seen.add(str(farmer.id))
                    locations.append({
                        "farmer_id": farmer.id,
                        "name": farmer.name,
                        "location": farmer.location,
                        "state": farmer.state,
                        "latitude": farmer.latitude,
                        "longitude": farmer.longitude,
                    })

            return OrderOut.model_validate(order).model_copy(
                update={"farmer_locations": locations}
            )

    return OrderOut.model_validate(order)

@router.get("", response_model=List[OrderOut])
async def list_orders(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        (await _order_query(db, current_user)).order_by(Order.created_at.desc())
    )
    orders = result.scalars().unique().all()
    return [
        await _add_farmer_locations(order, db)
        for order in orders
    ]


@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
async def create_order(
    payload: OrderCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "retailer":
        raise HTTPException(status_code=403, detail="Only retailers can place orders")
    if not payload.items:
        raise HTTPException(status_code=422, detail="An order must contain at least one produce listing")
    produce_ids = [item.produce_id for item in payload.items]
    if len(set(produce_ids)) != len(produce_ids):
        raise HTTPException(status_code=422, detail="An order cannot contain the same listing more than once")

    lines = []
    total = Decimal("0")
    seller_items: dict[UUID, list[str]] = {}
    for item_data in payload.items:
        if item_data.quantity <= 0:
            raise HTTPException(status_code=422, detail="Order quantities must be positive")
        res = await db.execute(
            select(Produce)
            .where(Produce.id == item_data.produce_id, Produce.is_active.is_(True))
            .with_for_update()
        )
        produce = res.scalar_one_or_none()
        if not produce:
            raise HTTPException(status_code=404, detail=f"Produce listing {item_data.produce_id} was not found or is inactive")
        if item_data.quantity > produce.stock_kg:
            raise HTTPException(
                status_code=409,
                detail=f"Only {produce.stock_kg} kg of {produce.name_en} is currently available",
            )
        line_total = produce.price * item_data.quantity
        total += line_total
        lines.append((produce, item_data.quantity, produce.price))
        produce.stock_kg -= item_data.quantity
        if produce.owner_user_id:
            seller_items.setdefault(produce.owner_user_id, []).append(
                f"{produce.name_en} x {item_data.quantity} kg"
            )
        elif produce.farmer_id:
            farmer_result = await db.execute(select(Farmer).where(Farmer.id == produce.farmer_id))
            farmer = farmer_result.scalar_one_or_none()
            if farmer and farmer.user_id:
                seller_items.setdefault(farmer.user_id, []).append(
                    f"{produce.name_en} x {item_data.quantity} kg"
                )

    order = Order(
        buyer_id=current_user.id,
        status="pending",
        total_amount=total,
        delivery_address=payload.delivery_address,
    )
    db.add(order)
    await db.flush()
    for produce, quantity, unit_price in lines:
        db.add(OrderItem(
            order_id=order.id,
            produce_id=produce.id,
            quantity=quantity,
            unit_price=unit_price,
        ))
    await db.flush()

    for seller_id, items in seller_items.items():
        await create_notification(
            db,
            seller_id,
            title="New order request",
            message=f"{current_user.full_name} requested {', '.join(items)}. Order #{str(order.id)[-8:]}.",
            type="order",
            related_id=str(order.id),
        )
    admins = (await db.execute(
        select(User).where(User.role == "admin", User.is_active.is_(True))
    )).scalars().all()
    for admin in admins:
        await create_notification(
            db,
            admin.id,
            title="New order",
            message=f"Order #{str(order.id)[-8:]} placed by {current_user.full_name} for ₹{total:.2f}.",
            type="order",
            related_id=str(order.id),
        )

    result = await db.execute(
        select(Order).where(Order.id == order.id).options(selectinload(Order.items))
    )
    return result.scalar_one()


@router.get("/{order_id}", response_model=OrderOut)
async def get_order(
    order_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Order).where(Order.id == order_id).options(selectinload(Order.items))
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    allowed = (
        current_user.role == "admin"
        or order.buyer_id == current_user.id
        or (
            current_user.role == "farmer"
            and await _farmer_owns_order(order.id, current_user.id, db)
        )
    )
    if not allowed:
        raise HTTPException(status_code=403, detail="You may only view your own order or a request for your listing")
    return await _add_farmer_locations(order, db)


@router.put("/{order_id}/status", response_model=OrderOut)
async def update_order_status(
    order_id: UUID,
    payload: OrderStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Order).where(Order.id == order_id).options(selectinload(Order.items))
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    new_status = payload.status
    old_status = order.status
    if current_user.role == "admin":
        allowed = True
    elif current_user.role == "retailer" and order.buyer_id == current_user.id:
        allowed = (old_status, new_status) in {
            ("pending", "cancelled"),
            ("shipped", "delivered"),
        }
    elif current_user.role == "farmer" and await _farmer_owns_order(order.id, current_user.id, db):
        allowed = (old_status, new_status) in {
            ("pending", "confirmed"),
            ("pending", "cancelled"),
            ("confirmed", "shipped"),
        }
    else:
        allowed = False
    if not allowed:
        raise HTTPException(
            status_code=403,
            detail=f"Status transition from {old_status} to {new_status} is not permitted for this account",
        )
    order.status = new_status
    await db.flush()
    await db.refresh(order)

    if order.buyer_id and old_status != new_status:
        await create_notification(
            db,
            order.buyer_id,
            title=f"Order {new_status.capitalize()}",
            message=f"Order #{str(order.id)[-8:]} has been updated to '{new_status}'.",
            type="order",
            related_id=str(order.id),
        )
    return order
