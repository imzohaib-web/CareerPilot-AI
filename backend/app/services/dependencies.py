"""Internal service-to-service authentication and user-context dependencies.

The Python FastAPI service is a private AI processing backend invoked only by
the primary Express application backend. End-user authentication (Clerk) is
enforced by Express; Express forwards the verified MongoDB user ID in
``X-User-Id`` alongside a shared ``X-Internal-Service-Key`` secret.
"""

import hmac

from bson import ObjectId
from fastapi import Header, HTTPException, status

from app import config


async def verify_internal_service(
    x_internal_service_key: str | None = Header(default=None, alias="X-Internal-Service-Key"),
) -> None:
    """Verify that the caller is an authorized internal backend service."""
    expected = config.INTERNAL_SERVICE_SECRET
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Internal service authentication is not configured",
        )
    if not x_internal_service_key or not hmac.compare_digest(
        x_internal_service_key, expected
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing internal service credentials",
        )


async def get_internal_user_id(
    x_user_id: str | None = Header(default=None, alias="X-User-Id"),
) -> str:
    """Extract and validate the Express-verified user ObjectId from ``X-User-Id``."""
    if not x_user_id or not x_user_id.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing X-User-Id header",
        )
    clean_id = x_user_id.strip()
    if not ObjectId.is_valid(clean_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid X-User-Id format",
        )
    return clean_id
