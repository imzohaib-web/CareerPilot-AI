"""Private AI skill-gap analysis route."""

import logging

from fastapi import APIRouter, Body, Depends, HTTPException, Request, status

from app.core.rate_limit import high_cost_rate_limit, limiter, require_high_cost_quota
from app.schemas.skill_gap import SkillGapRequest, SkillGapResponse
from app.services import skill_gap_service
from app.services.ai.qwen_service import AIServiceError
from app.services.dependencies import get_internal_user_id, verify_internal_service

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/internal/skill-gap",
    tags=["internal-skill-gap"],
    dependencies=[Depends(verify_internal_service)],
)


@router.post("/analyze", response_model=SkillGapResponse)
@limiter.limit(high_cost_rate_limit)
async def analyze_gap_route(
    request: Request,
    payload: SkillGapRequest = Body(...),
    user_id: str = Depends(get_internal_user_id),
    _: None = Depends(require_high_cost_quota),
) -> SkillGapResponse:
    """Analyze missing skills for the user's target role using RAG + Qwen."""
    try:
        return await skill_gap_service.analyze_gap(user_id, payload)
    except AIServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        )
