"""Private AI resume route: PDF parsing + structured Qwen analysis."""

import logging

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status

from app.core.rate_limit import high_cost_rate_limit, limiter, require_high_cost_quota
from app.schemas.resume import ResumeAnalysisResponse
from app.services import resume_service
from app.services.ai.qwen_service import AIConfigurationError, AIServiceError
from app.services.dependencies import get_internal_user_id, verify_internal_service

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/internal/resume",
    tags=["internal-resume"],
    dependencies=[Depends(verify_internal_service)],
)


@router.post("/analyze", response_model=ResumeAnalysisResponse)
@limiter.limit(high_cost_rate_limit)
async def upload_and_analyze(
    request: Request,
    file: UploadFile = File(..., description="PDF resume file"),
    user_id: str = Depends(get_internal_user_id),
    _: None = Depends(require_high_cost_quota),
) -> ResumeAnalysisResponse:
    """Validate PDF, extract text via PyMuPDF, run AI analysis, store, and return result."""
    try:
        extracted_text, filename = await resume_service.validate_and_extract(file)
    except resume_service.ResumeValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )

    try:
        return await resume_service.upload_and_analyze(
            user_id=user_id,
            extracted_text=extracted_text,
            filename=filename,
        )
    except AIConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        )
    except AIServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        )
