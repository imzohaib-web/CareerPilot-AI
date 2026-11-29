"""Private RAG (Retrieval-Augmented Generation) REST API routes."""

import logging

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from motor.motor_asyncio import AsyncIOMotorDatabase

from app import config
from app.core.rate_limit import (
    limiter,
    low_cost_rate_limit,
    medium_cost_rate_limit,
    require_low_cost_quota,
    require_medium_cost_quota,
)
from app.database.mongodb import get_db
from app.schemas.rag import (
    DocumentIngestRequest,
    DocumentUploadResponse,
    KnowledgeBaseStats,
    RAGChatRequest,
    RAGChatResponse,
    RAGQueryRequest,
    RetrievalResult,
)
from app.services import knowledge_seeder, rag_service
from app.services.dependencies import get_internal_user_id, verify_internal_service

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/internal/rag",
    tags=["internal-rag"],
    dependencies=[Depends(verify_internal_service)],
)


@router.post("/documents/upload", response_model=DocumentUploadResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit(low_cost_rate_limit)
async def upload_document(
    request: Request,
    payload: DocumentIngestRequest,
    user_id: str = Depends(get_internal_user_id),
    _: None = Depends(require_low_cost_quota),
) -> DocumentUploadResponse:
    """Ingest a new job description or career document into vector chunks."""
    content_bytes = len(payload.content.encode("utf-8"))

    if content_bytes > config.RAG_MAX_TEXT_BYTES_PER_USER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Document exceeds maximum allowable text size of {config.RAG_MAX_TEXT_BYTES_PER_USER // (1024 * 1024)} MB",
        )

    existing = await rag_service.list_user_documents(user_id=user_id)
    user_docs = [d for d in existing if d.scope != "global" and d.user_id == user_id]

    if len(user_docs) >= config.RAG_MAX_DOCUMENTS_PER_USER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Document upload cap reached (maximum {config.RAG_MAX_DOCUMENTS_PER_USER} documents per user)",
        )

    cumulative_bytes = sum(getattr(d, "content_length", 0) for d in user_docs)
    if cumulative_bytes + content_bytes > config.RAG_MAX_TEXT_BYTES_PER_USER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Total document storage limit reached (maximum {config.RAG_MAX_TEXT_BYTES_PER_USER // (1024 * 1024)} MB per user)",
        )

    try:
        return await rag_service.ingest_document(user_id=user_id, payload=payload)
    except Exception as exc:
        logger.exception("Failed to ingest document for user %s", user_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to ingest document into knowledge base",
        ) from exc


@router.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: str,
    user_id: str = Depends(get_internal_user_id),
) -> None:
    """Delete an ingested document and its vector chunks."""
    deleted = await rag_service.delete_document(user_id=user_id, document_id=document_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found or access denied",
        )


@router.post("/query", response_model=RetrievalResult)
@limiter.limit(low_cost_rate_limit)
async def query_knowledge_base(
    request: Request,
    payload: RAGQueryRequest,
    user_id: str = Depends(get_internal_user_id),
    _: None = Depends(require_low_cost_quota),
) -> RetrievalResult:
    """Perform hybrid vector + BM25 similarity search over knowledge base chunks."""
    chunks = await rag_service.retrieve_context(
        user_id=user_id,
        query=payload.query,
        top_k=payload.top_k,
        category_filter=payload.category_filter,
    )
    return RetrievalResult(
        query=payload.query,
        chunks=chunks,
        total_retrieved=len(chunks),
        status=getattr(chunks, "status", "grounded"),
    )


@router.post("/chat", response_model=RAGChatResponse)
@limiter.limit(medium_cost_rate_limit)
async def grounded_chat(
    request: Request,
    payload: RAGChatRequest,
    user_id: str = Depends(get_internal_user_id),
    _: None = Depends(require_medium_cost_quota),
) -> RAGChatResponse:
    """Ask a question and receive an AI answer grounded in retrieved document context."""
    try:
        return await rag_service.grounded_chat(
            user_id=user_id,
            message=payload.message,
            top_k=payload.top_k,
            document_ids=payload.document_ids,
            allow_general_knowledge=payload.allow_general_knowledge,
        )
    except Exception as exc:
        logger.exception("Failed to execute RAG chat for user %s", user_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate grounded RAG response",
        ) from exc


@router.post("/chat/stream")
@limiter.limit(medium_cost_rate_limit)
async def stream_grounded_chat(
    request: Request,
    payload: RAGChatRequest,
    user_id: str = Depends(get_internal_user_id),
    _: None = Depends(require_medium_cost_quota),
) -> StreamingResponse:
    """Stream token deltas for RAG grounded advisor chat as text/event-stream SSE events."""
    if not config.STREAMING_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="Streaming is currently disabled",
        )

    headers = {
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
    }
    return StreamingResponse(
        rag_service.stream_grounded_chat(
            user_id=user_id,
            message=payload.message,
            top_k=payload.top_k,
            document_ids=payload.document_ids,
            allow_general_knowledge=payload.allow_general_knowledge,
            request=request,
        ),
        media_type="text/event-stream",
        headers=headers,
    )


def _get_optional_db() -> AsyncIOMotorDatabase | None:
    """Return database handle if connected, otherwise None for resilient offline fallback."""
    try:
        return get_db()
    except Exception:
        return None


@router.get("/knowledge-base/stats", response_model=KnowledgeBaseStats)
async def get_knowledge_base_stats(
    db: AsyncIOMotorDatabase | None = Depends(_get_optional_db),
) -> KnowledgeBaseStats:
    """Retrieve curated global knowledge base statistics, category breakdown, and status."""
    return await knowledge_seeder.get_knowledge_base_stats(db=db)
