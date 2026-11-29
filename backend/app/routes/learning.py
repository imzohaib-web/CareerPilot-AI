"""Private AI skill assessment generation route."""

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.rate_limit import high_cost_rate_limit, limiter, require_high_cost_quota
from app.schemas.learning import SkillQuizResponse
from app.services import learning_service
from app.services.ai.qwen_service import AIServiceError
from app.services.dependencies import get_internal_user_id, verify_internal_service

router = APIRouter(
    prefix="/internal/learning",
    tags=["internal-learning"],
    dependencies=[Depends(verify_internal_service)],
)


@router.post(
    "/roadmaps/{roadmap_id}/tasks/{task_id}/assessment",
    response_model=SkillQuizResponse,
)
@limiter.limit(high_cost_rate_limit)
async def start_skill_quiz(
    request: Request,
    roadmap_id: str,
    task_id: str,
    user_id: str = Depends(get_internal_user_id),
    _: None = Depends(require_high_cost_quota),
) -> SkillQuizResponse:
    """Generate a 10-question skill verification quiz for a roadmap task."""
    try:
        return await learning_service.start_quiz(user_id, roadmap_id, task_id)
    except AIServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc
