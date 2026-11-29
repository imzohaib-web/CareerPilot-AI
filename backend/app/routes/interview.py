"""Private AI mock interview routes: question generation and STAR evaluation."""

import logging

from fastapi import APIRouter, Body, Depends, HTTPException, Path, Request, status

from app.core.rate_limit import high_cost_rate_limit, limiter, require_high_cost_quota
from app.schemas.interview import (
    InterviewResponse,
    InterviewStartRequest,
    InterviewSubmitRequest,
)
from app.services import interview_service
from app.services.ai.qwen_service import AIServiceError
from app.services.dependencies import get_internal_user_id, verify_internal_service

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/internal/interview",
    tags=["internal-interview"],
    dependencies=[Depends(verify_internal_service)],
)


@router.post("/start", response_model=InterviewResponse)
@limiter.limit(high_cost_rate_limit)
async def start_interview_route(
    request: Request,
    payload: InterviewStartRequest = Body(...),
    user_id: str = Depends(get_internal_user_id),
    _: None = Depends(require_high_cost_quota),
) -> InterviewResponse:
    """Start a new mock interview session and generate role-tailored questions."""
    try:
        return await interview_service.start_interview(user_id, payload)
    except AIServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        )


@router.post("/{interview_id}/submit", response_model=InterviewResponse)
@limiter.limit(high_cost_rate_limit)
async def submit_interview_route(
    request: Request,
    interview_id: str = Path(..., description="ID of the interview session"),
    payload: InterviewSubmitRequest = Body(...),
    user_id: str = Depends(get_internal_user_id),
    _: None = Depends(require_high_cost_quota),
) -> InterviewResponse:
    """Submit candidate answers to be evaluated and scored by AI."""
    try:
        return await interview_service.submit_interview(
            user_id=user_id,
            interview_id=interview_id,
            payload=payload,
        )
    except AIServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        )
