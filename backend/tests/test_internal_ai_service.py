"""Verification tests for the refactored private FastAPI AI service.

Covers:
- Health & readiness endpoints (/health/ping, /health, /ready)
- Internal service-to-service authentication (X-Internal-Service-Key, X-User-Id)
- Retirement of legacy /api/auth, /api/profile, /api/progress routes
- Every retained AI & RAG capability under /internal/*
"""

from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

from bson import ObjectId
from fastapi.testclient import TestClient

from app import config
from app.main import app
from app.schemas.chat import ChatMessage, MentorChatResponse
from app.schemas.interview import (
    InterviewFeedback,
    InterviewQuestion,
    InterviewResponse,
    QuestionEvaluation,
)
from app.schemas.learning import SkillQuizQuestion, SkillQuizResponse
from app.schemas.rag import (
    ChunkSource,
    DocumentUploadResponse,
    KnowledgeBaseStats,
    RAGChatResponse,
)
from app.schemas.resume import ResumeAnalysis, ResumeAnalysisResponse, ResumeSections
from app.schemas.roadmap import (
    RoadmapContent,
    RoadmapPhase,
    RoadmapResponse,
    RoadmapTask,
)
from app.schemas.skill_gap import SkillGapAnalysis, SkillGapResponse

VALID_USER_ID = str(ObjectId())
INTERNAL_HEADERS = {
    "X-Internal-Service-Key": config.INTERNAL_SERVICE_SECRET,
    "X-User-Id": VALID_USER_ID,
}


def test_health_and_readiness_endpoints():
    client = TestClient(app)

    ping = client.get("/health/ping")
    assert ping.status_code == 200
    assert ping.json() == {"ok": True}

    health = client.get("/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["service"] == "careerpilot-ai"
    assert "ai_configured" in body

    with patch.object(config, "ALIBABA_CLOUD_API_KEY", "test-key"), patch.object(
        config, "INTERNAL_SERVICE_SECRET", "test-secret"
    ):
        ready = client.get("/ready")
        assert ready.status_code == 200
        assert ready.json()["ready"] is True

    with patch.object(config, "ALIBABA_CLOUD_API_KEY", ""):
        not_ready = client.get("/ready")
        assert not_ready.status_code == 503
        assert not_ready.json()["ready"] is False


def test_internal_auth_rejects_unauthenticated_and_invalid_user_id():
    client = TestClient(app)

    no_key = client.post("/internal/ai/test", json={"message": "hello"})
    assert no_key.status_code == 401

    wrong_key = client.post(
        "/internal/ai/test",
        json={"message": "hello"},
        headers={"X-Internal-Service-Key": "wrong-key", "X-User-Id": VALID_USER_ID},
    )
    assert wrong_key.status_code == 401

    bad_uid = client.post(
        "/internal/ai/test",
        json={"message": "hello"},
        headers={
            "X-Internal-Service-Key": config.INTERNAL_SERVICE_SECRET,
            "X-User-Id": "not-an-oid",
        },
    )
    assert bad_uid.status_code == 400


def test_legacy_auth_and_crud_routes_are_retired():
    client = TestClient(app)
    for path in ["/api/auth/login", "/api/auth/register", "/api/profile", "/api/progress"]:
        res = client.get(path)
        assert res.status_code in (404, 405)


def test_all_retained_internal_ai_capabilities():
    client = TestClient(app)
    now = datetime.now(timezone.utc)

    # 1. AI Connectivity Test
    with patch(
        "app.services.ai.qwen_service.chat",
        new=AsyncMock(return_value=("Hi!", "qwen-plus")),
    ):
        res = client.post(
            "/internal/ai/test", json={"message": "ping"}, headers=INTERNAL_HEADERS
        )
        assert res.status_code == 200
        assert res.json()["success"] is True

    # 2. Resume PDF Analyze
    fake_analysis = ResumeAnalysisResponse(
        id=str(ObjectId()),
        user_id=VALID_USER_ID,
        filename="cv.pdf",
        extracted_text_length=120,
        analysis=ResumeAnalysis(
            score=82,
            summary="Solid backend resume.",
            strengths=["Python"],
            weaknesses=["Missing metrics"],
            missing_info=[],
            improvements=["Quantify impact"],
            skills_detected=["Python", "FastAPI"],
            sections=ResumeSections(),
        ),
        analyzed_at=now,
        model="qwen-plus",
    )
    with patch(
        "app.services.resume_service.validate_and_extract",
        new=AsyncMock(return_value=("Python FastAPI", "cv.pdf")),
    ), patch(
        "app.services.resume_service.upload_and_analyze",
        new=AsyncMock(return_value=fake_analysis),
    ):
        res = client.post(
            "/internal/resume/analyze",
            files={"file": ("cv.pdf", b"%PDF-1.4 sample", "application/pdf")},
            headers=INTERNAL_HEADERS,
        )
        assert res.status_code == 200
        assert res.json()["analysis"]["score"] == 82

    # 3. Skill Gap Analysis
    fake_gap = SkillGapResponse(
        id=str(ObjectId()),
        user_id=VALID_USER_ID,
        target_role="Backend Engineer",
        target_job_description="FastAPI, Docker, MongoDB",
        analysis=SkillGapAnalysis(
            summary="Good Python base; add Docker.",
            missing_technical_skills=["Docker"],
            missing_soft_skills=[],
            required_proficiencies=[],
            match_score=75,
        ),
        model="qwen-plus",
        created_at=now,
    )
    with patch(
        "app.services.skill_gap_service.analyze_gap",
        new=AsyncMock(return_value=fake_gap),
    ):
        res = client.post(
            "/internal/skill-gap/analyze",
            json={
                "resume_data": "Python FastAPI",
                "target_role": "Backend Engineer",
                "target_job_description": "FastAPI, Docker, MongoDB",
            },
            headers=INTERNAL_HEADERS,
        )
        assert res.status_code == 200
        assert res.json()["analysis"]["match_score"] == 75

    # 4. Roadmap Generation
    roadmap_id = str(ObjectId())
    fake_roadmap = RoadmapResponse(
        id=roadmap_id,
        user_id=VALID_USER_ID,
        target_role="Backend Engineer",
        time_frame_weeks=4,
        weekly_hours=10,
        roadmap=RoadmapContent(
            title="Backend Roadmap",
            target_role="Backend Engineer",
            total_duration_weeks=4,
            summary="4-week plan",
            phases=[
                RoadmapPhase(
                    phase_number=1,
                    name="Containers",
                    duration_weeks=2,
                    focus="Docker",
                    tasks=[
                        RoadmapTask(
                            id="task-1",
                            title="Learn Docker",
                            skill="Docker",
                            description="Containerize FastAPI",
                            action="Write Dockerfile",
                            resource="Docker Docs",
                            milestone="Running container",
                            estimated_hours=4,
                        )
                    ],
                )
            ],
        ),
        completed_tasks=[],
        model="qwen-plus",
        created_at=now,
    )
    with patch(
        "app.services.roadmap_service.generate_roadmap",
        new=AsyncMock(return_value=fake_roadmap),
    ):
        res = client.post(
            "/internal/roadmap/generate",
            json={
                "target_role": "Backend Engineer",
                "skill_gaps": ["Docker"],
                "time_frame_weeks": 4,
                "weekly_hours": 10,
            },
            headers=INTERNAL_HEADERS,
        )
        assert res.status_code == 200
        assert res.json()["roadmap"]["title"] == "Backend Roadmap"

    # 5. Quiz Generation
    fake_quiz = SkillQuizResponse(
        id=str(ObjectId()),
        roadmap_id=roadmap_id,
        task_id="task-1",
        skill="Docker",
        status="in_progress",
        model="qwen-plus",
        created_at=now,
        questions=[
            SkillQuizQuestion(
                id="q-1",
                question="What does EXPOSE do?",
                options=["A", "B", "C", "D"],
            )
        ],
    )
    with patch(
        "app.services.learning_service.start_quiz",
        new=AsyncMock(return_value=fake_quiz),
    ):
        res = client.post(
            f"/internal/learning/roadmaps/{roadmap_id}/tasks/task-1/assessment",
            headers=INTERNAL_HEADERS,
        )
        assert res.status_code == 200
        assert res.json()["skill"] == "Docker"

    # 6. Mock Interview Start & Submit
    interview_id = str(ObjectId())
    q1 = InterviewQuestion(
        id="q-1",
        question="Explain REST vs gRPC.",
        category="technical",
        hint="Compare transport and schema.",
    )
    fake_interview_start = InterviewResponse(
        id=interview_id,
        user_id=VALID_USER_ID,
        target_role="Backend Engineer",
        experience_level="student",
        questions=[q1],
        answers=[],
        feedback=None,
        status="in_progress",
        model="qwen-plus",
        created_at=now,
        completed_at=None,
    )
    fake_interview_eval = InterviewResponse(
        id=interview_id,
        user_id=VALID_USER_ID,
        target_role="Backend Engineer",
        experience_level="student",
        questions=[q1],
        answers=[],
        feedback=InterviewFeedback(
            overall_score=85,
            summary="Clear comparison.",
            evaluations=[
                QuestionEvaluation(
                    question_id="q-1",
                    score=85,
                    strengths=["Clear"],
                    improvements=["Mention HTTP/2"],
                    ideal_answer="gRPC uses HTTP/2 and Protobuf.",
                )
            ],
            recommended_actions=["Practice system design"],
        ),
        status="completed",
        model="qwen-plus",
        created_at=now,
        completed_at=now,
    )
    with patch(
        "app.services.interview_service.start_interview",
        new=AsyncMock(return_value=fake_interview_start),
    ), patch(
        "app.services.interview_service.submit_interview",
        new=AsyncMock(return_value=fake_interview_eval),
    ):
        start_res = client.post(
            "/internal/interview/start",
            json={"target_role": "Backend Engineer", "question_count": 1},
            headers=INTERNAL_HEADERS,
        )
        assert start_res.status_code == 200
        assert start_res.json()["status"] == "in_progress"

        submit_res = client.post(
            f"/internal/interview/{interview_id}/submit",
            json={"answers": [{"question_id": "q-1", "answer": "REST uses JSON over HTTP."}]},
            headers=INTERNAL_HEADERS,
        )
        assert submit_res.status_code == 200
        assert submit_res.json()["feedback"]["overall_score"] == 85

    # 7. Career Mentor Sync & Streaming
    fake_chat = MentorChatResponse(
        conversation_id=str(ObjectId()),
        message=ChatMessage(
            role="assistant",
            content="Focus on Docker next.",
            created_at=now,
        ),
        model="qwen-plus",
        citations=[],
    )

    async def _fake_stream(*_args, **_kwargs):
        yield "event: start\ndata: {}\n\n"
        yield 'event: delta\ndata: {"delta": "Hello"}\n\n'
        yield 'event: done\ndata: {"reply": "Hello"}\n\n'

    with patch(
        "app.services.chat_service.send_message",
        new=AsyncMock(return_value=fake_chat),
    ), patch("app.services.chat_service.stream_message", side_effect=_fake_stream):
        chat_res = client.post(
            "/internal/chat/message",
            json={"message": "What should I learn next?"},
            headers=INTERNAL_HEADERS,
        )
        assert chat_res.status_code == 200
        assert chat_res.json()["message"]["content"] == "Focus on Docker next."

        stream_res = client.post(
            "/internal/chat/stream" if False else "/internal/chat/message/stream",
            json={"message": "Stream test"},
            headers=INTERNAL_HEADERS,
        )
        assert stream_res.status_code == 200
        assert "event: delta" in stream_res.text

    # 8. RAG Upload, Query, Chat, Stream, Delete, Stats
    doc_id = str(ObjectId())
    fake_upload = DocumentUploadResponse(
        document_id=doc_id,
        title="Backend Rubric",
        chunk_count=3,
        message="Ingested",
    )
    fake_chunk = ChunkSource(
        chunk_id="c1",
        document_id=doc_id,
        document_title="Backend Rubric",
        chunk_index=0,
        content="Use connection pooling.",
        similarity_score=0.91,
        fused_score=0.91,
        scope="user",
    )
    fake_rag_chat = RAGChatResponse(
        reply="Use connection pooling [1].",
        sources=[],
        retrieval_status="grounded",
        model_used="qwen-plus",
    )
    fake_stats = KnowledgeBaseStats(
        total_documents=34,
        total_chunks=200,
        user_documents=1,
        user_chunks=3,
        categories={"backend": 10},
        chunk_categories={"backend": 50},
        retrieval_backend="in_memory",
        seeded=True,
        seeder_status="completed",
    )
    with patch(
        "app.services.rag_service.list_user_documents", new=AsyncMock(return_value=[])
    ), patch(
        "app.services.rag_service.ingest_document",
        new=AsyncMock(return_value=fake_upload),
    ), patch(
        "app.services.rag_service.retrieve_context",
        new=AsyncMock(return_value=[fake_chunk]),
    ), patch(
        "app.services.rag_service.grounded_chat",
        new=AsyncMock(return_value=fake_rag_chat),
    ), patch(
        "app.services.rag_service.stream_grounded_chat", side_effect=_fake_stream
    ), patch(
        "app.services.rag_service.delete_document", new=AsyncMock(return_value=True)
    ), patch(
        "app.services.knowledge_seeder.get_knowledge_base_stats",
        new=AsyncMock(return_value=fake_stats),
    ):
        up = client.post(
            "/internal/rag/documents/upload",
            json={
                "title": "Backend Rubric",
                "content": "Use connection pooling.",
                "category": "role_rubric",
            },
            headers=INTERNAL_HEADERS,
        )
        assert up.status_code == 201

        q = client.post(
            "/internal/rag/query",
            json={"query": "connection pooling", "top_k": 3},
            headers=INTERNAL_HEADERS,
        )
        assert q.status_code == 200
        assert q.json()["total_retrieved"] == 1

        rc = client.post(
            "/internal/rag/chat",
            json={"message": "How should I manage DB connections?"},
            headers=INTERNAL_HEADERS,
        )
        assert rc.status_code == 200
        assert rc.json()["retrieval_status"] == "grounded"

        rs = client.post(
            "/internal/rag/chat/stream",
            json={"message": "Stream RAG"},
            headers=INTERNAL_HEADERS,
        )
        assert rs.status_code == 200
        assert "event: done" in rs.text

        dl = client.delete(
            f"/internal/rag/documents/{doc_id}", headers=INTERNAL_HEADERS
        )
        assert dl.status_code == 204

        st = client.get(
            "/internal/rag/knowledge-base/stats",
            headers={"X-Internal-Service-Key": config.INTERNAL_SERVICE_SECRET},
        )
        assert st.status_code == 200
        assert st.json()["total_documents"] == 34
