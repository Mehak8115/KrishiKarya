import io
from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..ai_service import registry
from ..database import get_db
from ..models.ai_grade import AIQualityGrade, DemandForecast
from ..models.farmer import Farmer
from ..models.produce import Produce
from ..models.user import User
from .auth import get_current_user, get_optional_current_user

router = APIRouter(prefix="/ai", tags=["ai"])


class AIAnalysisResult(BaseModel):
    tool: str
    status: str
    badge: str
    badge_label: str
    confidence: int
    detail: dict
    recommendation: str


class AIAnalysisBundle(BaseModel):
    produce: dict
    summary: str
    results: dict[str, Optional[AIAnalysisResult]]


class DemandPoint(BaseModel):
    date: str
    actual: Optional[float] = None
    forecast: Optional[float] = None


class DemandForecastResult(BaseModel):
    produce: str
    city: str
    unit: str
    history: list[DemandPoint]
    forecast: list[DemandPoint]
    trend: str
    trend_pct: float
    insight: str
    notice: str
    dataset: str


class MatchScore(BaseModel):
    produce_id: str
    farmer_id: str
    farmer_name: str
    produce: str
    location: str
    grade: str
    price: float
    stock_kg: float
    match_score: int
    match_reason: str


class MatchResult(BaseModel):
    retailer_need: str
    matches: list[MatchScore]


def _compute_match_score(produce_name, location, grade, stock_kg,
                         need_produce, need_qty, need_grade, need_location):
    if produce_name.lower() != need_produce.lower():
        return 0, []
    score, reasons = 40, []
    grade_map = {"A": 3, "B": 2, "C": 1}
    listing_grade = grade_map.get(grade, 1)
    requested_grade = grade_map.get(need_grade.upper(), 2)
    if listing_grade >= requested_grade:
        score += 25
        if grade == "A":
            reasons.append("Grade A produce")
    else:
        score += max(0, 25 - (requested_grade - listing_grade) * 10)
    if float(stock_kg) >= need_qty:
        score += 20
        reasons.append(f"Sufficient stock ({float(stock_kg):.0f} kg)")
    else:
        score += int(20 * float(stock_kg) / need_qty)
        reasons.append(f"Partial stock ({float(stock_kg):.0f} kg)")
    requested_location = need_location.lower()
    if requested_location in ("all", ""):
        score += 10
    elif requested_location in location.lower() or location.lower() in requested_location:
        score += 15
        reasons.append(f"Near your location ({location})")
    return min(score, 100), reasons


async def _read_image_upload(file: UploadFile) -> bytes:
    if file.content_type not in ("image/jpeg", "image/png"):
        raise HTTPException(status_code=422, detail="Only JPG and PNG images are accepted")
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=422, detail="Uploaded image is empty")
    if len(contents) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image must be smaller than 8 MB")
    try:
        with Image.open(io.BytesIO(contents)) as image:
            image.verify()
    except (OSError, UnidentifiedImageError) as exc:
        raise HTTPException(status_code=422, detail="Uploaded file is not a valid image") from exc
    return contents


@router.post("/analyze-all", response_model=AIAnalysisBundle)
async def analyze_all_crops(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    contents = await _read_image_upload(file)
    try:
        predictions = registry.analyze_all(contents, file.filename or "uploaded-image")
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    predictions["results"] = {
        tool: ({"tool": tool, **prediction} if prediction is not None else None)
        for tool, prediction in predictions["results"].items()
    }
    result = AIAnalysisBundle(**predictions)
    for tool, prediction in result.results.items():
        if prediction is None:
            continue
        db.add(AIQualityGrade(
            user_id=current_user.id if current_user else None,
            tool=tool,
            grade_result=prediction.detail.get("grade") if tool == "quality" else None,
            badge=prediction.badge,
            confidence=prediction.confidence,
            detail=prediction.detail,
            recommendation=prediction.recommendation,
        ))
    return result


@router.post("/analyze", response_model=AIAnalysisResult)
async def analyze_crop(
    file: UploadFile = File(...),
    tool: Literal["disease", "ripeness", "quality"] = Form(...),
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    contents = await _read_image_upload(file)
    try:
        prediction = registry.predict_image(tool, contents, file.filename or "uploaded-image")
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    result = AIAnalysisResult(tool=tool, **prediction)
    db.add(AIQualityGrade(
        user_id=current_user.id if current_user else None,
        tool=tool,
        grade_result=result.status if tool == "quality" else None,
        badge=result.badge,
        confidence=result.confidence,
        detail=result.detail,
        recommendation=result.recommendation,
    ))
    return result


@router.get("/history")
async def ai_history(
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (await db.execute(
        select(AIQualityGrade)
        .where(AIQualityGrade.user_id == current_user.id)
        .order_by(AIQualityGrade.analyzed_at.desc())
        .limit(limit)
    )).scalars().all()
    return [
        {
            "id": str(row.id),
            "tool": row.tool,
            "grade_result": row.grade_result,
            "badge": row.badge,
            "confidence": row.confidence,
            "detail": row.detail,
            "recommendation": row.recommendation,
            "analyzed_at": row.analyzed_at.isoformat() if row.analyzed_at else None,
        }
        for row in rows
    ]


@router.get("/demand-forecast", response_model=DemandForecastResult)
async def demand_forecast(
    produce: str = Query("tomato", min_length=2, max_length=40),
    city: str = Query("Delhi", min_length=2, max_length=40),
    days: int = Query(7, ge=7, le=14),
    db: AsyncSession = Depends(get_db),
):
    try:
        result = DemandForecastResult(**registry.forecast_demand(produce, city, days))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    db.add(DemandForecast(produce=produce.lower(), forecast_data=result.model_dump()))
    return result


@router.get("/match-farmers", response_model=MatchResult)
async def match_farmers(
    produce: str = Query(..., min_length=1, max_length=100),
    qty_kg: float = Query(100, ge=1),
    grade: str = Query("B", pattern="^[ABC]$"),
    location: str = Query("all", max_length=100),
    db: AsyncSession = Depends(get_db),
):
    base_stmt = (
        select(Produce.id, Produce.name_en, Produce.location, Produce.grade,
               Produce.price, Produce.stock_kg,
               Farmer.name.label("farmer_name"), Farmer.id.label("farmer_id"))
        .outerjoin(Farmer, Produce.farmer_id == Farmer.id)
        .where(Produce.is_active.is_(True))
    )
    rows = (await db.execute(
        base_stmt.where(func.lower(Produce.name_en) == produce.strip().lower())
    )).fetchall()
    if not rows:
        rows = (await db.execute(
            base_stmt.where(func.lower(Produce.name_en).contains(produce.strip().lower()))
        )).fetchall()

    matches = []
    for row in rows:
        score, reasons = _compute_match_score(
            row.name_en, row.location or "", row.grade or "C", row.stock_kg,
            produce.strip(), qty_kg, grade, location,
        )
        if score == 0:
            continue
        reasons.append(f"₹{float(row.price):.0f} per unit")

        matches.append(MatchScore(
            produce_id=str(row.id),
            farmer_id=str(row.farmer_id) if row.farmer_id else "",
            farmer_name=row.farmer_name or "Unknown Farmer",
            produce=row.name_en,
            location=row.location or "",
            grade=row.grade or "C",
            price=float(row.price),
            stock_kg=float(row.stock_kg),
            match_score=score,
            match_reason=", ".join(reasons),
        ))
    matches.sort(key=lambda result: result.match_score, reverse=True)
    return MatchResult(
        retailer_need=f"{qty_kg:.0f} kg of {produce.capitalize()} (minimum Grade {grade})",
        matches=matches[:5],
    )
