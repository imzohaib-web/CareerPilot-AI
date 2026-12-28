"""Private AI roadmap generation route."""

import logging

from fastapi import APIRouter, Body, Depends, HTTPException, Request, status

from app.core.rate_limit import high_cost_rate_limit, limiter, require_high_cost_quota
from app.schemas.roadmap import RoadmapRequest, RoadmapResponse
from app.services import roadmap_service
from app.services.ai.qwen_service import AIServiceError
from app.services.dependencies import get_internal_user_id, verify_internal_service

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/internal/roadmap",
    tags=["internal-roadmap"],
    dependencies=[Depends(verify_internal_service)],
)


@router.post("/generate", response_model=RoadmapResponse)
@limiter.limit(high_cost_rate_limit)
async def generate_roadmap_route(
    request: Request,
    payload: RoadmapRequest = Body(...),
    user_id: str = Depends(get_internal_user_id),
    _: None = Depends(require_high_cost_quota),
) -> RoadmapResponse:
    """Generate a personalized phased learning roadmap via RAG + Qwen."""
    try:
        return await roadmap_service.generate_roadmap(user_id, payload)
    except AIServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        )
