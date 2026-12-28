import asyncio
from datetime import datetime, timezone
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from bson import ObjectId

from app.database.mongodb import close_db, connect_db, get_db, is_connected
from app.services.security import hash_password, verify_password


async def seed_demo():
    connected = await connect_db()
    if not connected or not is_connected():
        raise RuntimeError("Could not connect to MongoDB to seed demo user.")

    db = get_db()
    email = "demo@careerpilot.ai"
    password = "CareerPilot2026!"
    pwd_hash = hash_password(password)
    now = datetime.now(timezone.utc)

    user = await db.users.find_one({"email": email})
    if user:
        await db.users.update_one(
            {"_id": user["_id"]},
            {"$set": {"password_hash": pwd_hash, "name": "Amina Tariq", "updated_at": now}},
        )
        user_oid = user["_id"]
        print(f"Updated existing demo user: {email} (ID: {user_oid})")
    else:
        new_user = {
            "_id": ObjectId(),
            "name": "Amina Tariq",
            "email": email,
            "password_hash": pwd_hash,
            "created_at": now,
            "updated_at": now,
        }
        res = await db.users.insert_one(new_user)
        user_oid = res.inserted_id
        print(f"Created new demo user: {email} (ID: {user_oid})")

    check = await db.users.find_one({"email": email})
    assert verify_password(password, check["password_hash"]), "Password verification check failed!"

    # 1. Career Profile (AI Engineer, 100% completeness)
    await db.career_profiles.update_one(
        {"user_id": user_oid},
        {
            "$set": {
                "user_id": user_oid,
                "education": "B.S. Computer Science",
                "university": "NUST",
                "experience_level": "early-career",
                "target_role": "AI Engineer",
                "career_goal": "Build and evaluate production LLM and RAG systems",
                "skills": ["Python", "FastAPI", "PyTorch", "RAG", "Vector Search", "Docker"],
                "updated_at": now,
            },
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )

    # 2. Resume Analysis (score: 78)
    await db.resumes.delete_many({"user_id": user_oid})
    await db.resumes.insert_one(
        {
            "user_id": user_oid,
            "filename": "amina_tariq_ai_engineer_resume.pdf",
            "extracted_text": "Amina Tariq - AI Engineer. Python, FastAPI, PyTorch, Docker, REST APIs.",
            "analysis": {
                "score": 78,
                "skills_detected": ["Python", "FastAPI", "PyTorch", "Docker", "REST APIs"],
                "strengths": [
                    "Clear backend API delivery with FastAPI",
                    "Hands-on PyTorch model fine-tuning project",
                ],
                "weaknesses": [
                    "Missing latency and evaluation metrics on RAG project bullets",
                    "No vector index benchmarking mentioned",
                ],
                "improvements": [
                    "Quantify retrieval recall or p95 latency on your RAG pipeline",
                    "Add evaluation harness details (precision@k, faithfulness)",
                ],
                "missing_info": ["Evaluation metrics"],
                "sections": {
                    "summary": "Early-career AI Engineer focused on Python and FastAPI services.",
                    "skills": ["Python", "FastAPI", "PyTorch", "Docker", "REST APIs"],
                    "experience": [],
                    "education": [],
                    "projects": [],
                },
            },
            "model": "qwen-plus",
            "analyzed_at": now,
            "uploaded_at": now,
        }
    )

    # 3. Roadmap (6 tasks total, 3 completed -> 50%)
    await db.roadmaps.delete_many({"user_id": user_oid})
    roadmap_id = ObjectId()
    await db.roadmaps.insert_one(
        {
            "_id": roadmap_id,
            "user_id": user_oid,
            "target_role": "AI Engineer",
            "time_frame_weeks": 4,
            "weekly_hours": 8,
            "completed_tasks": ["task-1", "task-2", "task-3"],
            "verified_tasks": ["task-1", "task-2"],
            "roadmap": {
                "title": "AI Engineer Readiness Plan",
                "target_role": "AI Engineer",
                "total_duration_weeks": 4,
                "summary": "4-week plan covering hybrid RAG retrieval, evaluation, and LLM serving.",
                "phases": [
                    {
                        "phase_number": 1,
                        "name": "Phase 1: Retrieval & Evaluation",
                        "duration_weeks": 2,
                        "focus": "Hybrid search, chunking, and offline retrieval metrics",
                        "tasks": [
                            {
                                "id": "task-1",
                                "title": "Implement hybrid BM25 + dense vector search with RRF",
                                "skill": "RAG",
                                "description": "Combine keyword and embedding scores.",
                                "action": "Build hybrid retriever",
                                "resource": "RAG Evaluation Guide",
                                "milestone": "Hybrid Retrieval",
                                "estimated_hours": 4,
                            },
                            {
                                "id": "task-2",
                                "title": "Evaluate retrieval precision@5 on 50 golden queries",
                                "skill": "LLM Evals",
                                "description": "Measure recall and faithfulness.",
                                "action": "Run eval script",
                                "resource": "Eval Harness Docs",
                                "milestone": "Eval Baseline",
                                "estimated_hours": 3,
                            },
                            {
                                "id": "task-3",
                                "title": "Add Pydantic structured output validation with retry",
                                "skill": "FastAPI",
                                "description": "Enforce strict schema parsing.",
                                "action": "Add schema validator",
                                "resource": "Pydantic v2 Docs",
                                "milestone": "Output Guardrails",
                                "estimated_hours": 2,
                            },
                        ],
                    },
                    {
                        "phase_number": 2,
                        "name": "Phase 2: Serving & Latency",
                        "duration_weeks": 2,
                        "focus": "Caching, rate limiting, and streaming responses",
                        "tasks": [
                            {
                                "id": "task-4",
                                "title": "Add Redis cache-aside for repeated embedding lookups",
                                "skill": "Vector Search",
                                "description": "Cut p95 embedding latency.",
                                "action": "Benchmark Redis cache",
                                "resource": "Redis Patterns",
                                "milestone": "Low-Latency Serving",
                                "estimated_hours": 4,
                            },
                            {
                                "id": "task-5",
                                "title": "Stream SSE tokens cleanly to React client",
                                "skill": "FastAPI",
                                "description": "Handle cancellation and timeouts.",
                                "action": "Implement SSE stream",
                                "resource": "FastAPI Streaming",
                                "milestone": "Streaming UX",
                                "estimated_hours": 3,
                            },
                            {
                                "id": "task-6",
                                "title": "Run end-to-end mock system design interview",
                                "skill": "System Design",
                                "description": "Practice RAG scaling trade-offs.",
                                "action": "Complete mock session",
                                "resource": "Interview Rubric",
                                "milestone": "Interview Ready",
                                "estimated_hours": 2,
                            },
                        ],
                    },
                ],
            },
            "created_at": now,
            "updated_at": now,
        }
    )

    # 4. Mock Interview (latest_score: 64)
    await db.interviews.delete_many({"user_id": user_oid})
    await db.interviews.insert_one(
        {
            "user_id": user_oid,
            "target_role": "AI Engineer",
            "experience_level": "early-career",
            "status": "completed",
            "questions": [
                {
                    "id": "q-1",
                    "question": "How would you evaluate a RAG pipeline before deploying it?",
                    "category": "technical",
                    "hint": "Separate retrieval recall from generation faithfulness.",
                }
            ],
            "answers": [
                {
                    "question_id": "q-1",
                    "answer": "I measure recall@k on a golden query set and check groundedness against retrieved chunks.",
                }
            ],
            "feedback": {
                "overall_score": 64,
                "summary": "Solid RAG evaluation intuition; add concrete latency and refusal thresholds.",
                "evaluations": [],
                "recommendations": ["Quantify p95 retrieval latency and refusal rate."],
            },
            "created_at": now,
            "completed_at": now,
        }
    )

    # 5. Skill Gap Analysis (match_score: 72)
    await db.skill_gap_analyses.delete_many({"user_id": user_oid})
    await db.skill_gap_analyses.insert_one(
        {
            "user_id": user_oid,
            "target_role": "AI Engineer",
            "target_job_description": "Build production RAG pipelines, vector search, LLM evaluation harnesses, and low-latency FastAPI services.",
            "analysis": {
                "summary": "Strong Python and FastAPI foundation; close gaps in hybrid vector indexing, retrieval evals, and Redis caching.",
                "missing_technical_skills": [
                    "Vector Index Benchmarking (HNSW / IVF)",
                    "LLM Evaluation Harnesses (Precision@K, Faithfulness)",
                    "Redis Cache-Aside for Embeddings",
                ],
                "missing_soft_skills": [
                    "Quantifying latency and cost trade-offs in design reviews",
                ],
                "required_proficiencies": [
                    {"area": "Retrieval & RAG", "skills": ["Hybrid BM25 + Vector Search", "Reranking", "Chunking"]},
                    {"area": "Backend & Serving", "skills": ["FastAPI", "Redis Caching", "SSE Streaming"]},
                ],
                "match_score": 72,
            },
            "sources": [],
            "created_at": now,
        }
    )

    # 6. Verified Skills
    await db.verified_skills.delete_many({"user_id": user_oid})
    await db.verified_skills.insert_many(
        [
            {
                "user_id": user_oid,
                "skill_key": "python",
                "skill_name": "Python",
                "score": 92,
                "source_roadmap_id": str(roadmap_id),
                "verified_at": now,
            },
            {
                "user_id": user_oid,
                "skill_key": "fastapi",
                "skill_name": "FastAPI",
                "score": 88,
                "source_roadmap_id": str(roadmap_id),
                "verified_at": now,
            },
        ]
    )

    print("Seeded AI Engineer persona (Profile 100%, Resume 78%, Roadmap 50%, Interview 64% -> Readiness 69%).")
    await close_db()


if __name__ == "__main__":
    asyncio.run(seed_demo())
