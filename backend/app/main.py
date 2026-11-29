"""CareerPilot AI — Private AI Processing & RAG Service (FastAPI)."""

import asyncio
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

from app import config
from app.core.rate_limit import (
    CircuitBreakerExceeded,
    DailyQuotaExceeded,
    RateLimitExceeded,
    limiter,
)
from app.database.mongodb import (
    close_db,
    connect_db,
    get_connection_status,
    get_db,
    is_connected,
)
from app.routes import (
    ai,
    chat,
    interview,
    learning,
    rag,
    resume,
    roadmap,
    skill_gap,
)
from app.services.knowledge_seeder import seed_knowledge_background

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


async def _startup_background_tasks() -> None:
    """Non-blocking background initialization tasks to ensure instant HTTP readiness."""
    try:
        connected = False
        try:
            connected = await asyncio.wait_for(connect_db(), timeout=10.0)
        except asyncio.TimeoutError:
            logger.warning("MongoDB initial connection attempt timed out; running in offline mode")
        except Exception as exc:
            logger.warning("MongoDB background connection failed (%s); running in offline mode", exc)

        if not connected:
            logger.warning("Running in memory mode: using local seed data")
            asyncio.create_task(seed_knowledge_background(offline=True, use_hash_fallback=True))
        else:
            asyncio.create_task(seed_knowledge_background(use_hash_fallback=True))

        try:
            db = get_db()
            if hasattr(db, "usage_counters"):
                await db.usage_counters.create_index("created_at", expireAfterSeconds=259200)
                await db.usage_counters.create_index([("user_id", 1), ("date", 1)], unique=True)
        except Exception as exc:
            logger.debug("Rate limit indexes skipped or pending connection: %s", exc)
    except Exception as exc:
        logger.warning("Unexpected error during startup background tasks: %s", exc)


@asynccontextmanager
async def lifespan(app: FastAPI):
    asyncio.create_task(_startup_background_tasks())
    yield
    await close_db()


app = FastAPI(title="CareerPilot AI Service", lifespan=lifespan)
app.state.limiter = limiter

# Private AI processing routers (all protected by X-Internal-Service-Key)
app.include_router(ai.router)
app.include_router(resume.router)
app.include_router(skill_gap.router)
app.include_router(roadmap.router)
app.include_router(learning.router)
app.include_router(interview.router)
app.include_router(chat.router)
app.include_router(rag.router)


@app.get("/health/ping")
async def health_ping() -> dict[str, bool]:
    """Lightweight liveness probe. Zero database or external calls."""
    return {"ok": True}


@app.get("/health")
async def health_check() -> dict:
    """Report AI service health, storage mode, and AI configuration status."""
    try:
        await connect_db()
        if is_connected():
            await get_db().command("ping")
    except Exception:
        pass
    base = get_connection_status()
    base["service"] = "careerpilot-ai"
    base["ai_configured"] = bool(config.ALIBABA_CLOUD_API_KEY)
    return base


@app.get("/ready")
async def readiness_check() -> JSONResponse:
    """Readiness probe verifying Qwen and internal auth configuration."""
    ai_ready = bool(config.ALIBABA_CLOUD_API_KEY)
    auth_ready = bool(config.INTERNAL_SERVICE_SECRET)
    ready = ai_ready and auth_ready
    payload = {
        "ready": ready,
        "ai_configured": ai_ready,
        "internal_auth_configured": auth_ready,
        "database": "connected" if is_connected() else "memory",
    }
    return JSONResponse(
        status_code=status.HTTP_200_OK if ready else status.HTTP_503_SERVICE_UNAVAILABLE,
        content=payload,
    )


@app.exception_handler(RateLimitExceeded)
async def rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    detail = f"Rate limit exceeded: {exc.detail}"
    response = JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": detail},
    )
    view_rate_limit = getattr(request.state, "view_rate_limit", None)
    if view_rate_limit:
        response = limiter._inject_headers(response, view_rate_limit) or response
    else:
        response.headers["Retry-After"] = "60"
    return response


@app.exception_handler(DailyQuotaExceeded)
async def daily_quota_handler(request: Request, exc: DailyQuotaExceeded) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": exc.detail, "reset_at": exc.reset_at},
        headers={"Retry-After": str(exc.retry_after)},
    )


@app.exception_handler(CircuitBreakerExceeded)
async def circuit_breaker_handler(request: Request, exc: CircuitBreakerExceeded) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": exc.detail},
        headers={"Retry-After": str(exc.retry_after)},
    )
