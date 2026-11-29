# CareerPilot AI

**CareerPilot AI** is an AI-powered career readiness and technical interview preparation platform for university students, fresh graduates, and early-career engineers. It connects profile setup, PDF resume analysis, skill-gap evaluation, phased learning roadmaps, skill verification quizzes, study tracking, a grounded RAG knowledge base, a multi-turn career mentor, and interactive mock interviews into a single continuous pipeline.

---
cd backend
.\venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
## Project Summary

Instead of isolated tools, CareerPilot AI carries user context forward across modules:

```text
Auth & Profile -> PDF Resume Analysis -> Skill Gap Analysis -> Phased Learning Roadmap -> Skill Quizzes & Study Tracker -> AI Career Mentor & RAG -> Mock Interview -> Progress Dashboard
```

- **Tech Stack:** React 19 + TypeScript + Vite 8 + Tailwind CSS 3 (frontend) · Python + FastAPI + Pydantic v2 + Motor/MongoDB (backend) · Alibaba Cloud Model Studio / DashScope (`qwen-plus` & `text-embedding-v3` via `AsyncOpenAI`).
- **Deployment Targets:** Vercel (frontend SPA) · Render (FastAPI backend) · MongoDB Atlas (with transparent in-memory offline fallback).

---

## Architecture

CareerPilot AI enforces strict layer separation: the frontend communicates exclusively with the FastAPI backend over REST + JWT Bearer auth, and only the backend communicates with MongoDB and Alibaba Cloud DashScope.

```mermaid
graph TD
    subgraph Client ["Frontend (React 19 + TypeScript + Vite)"]
        Pages["Pages & UI<br/>(Dashboard, Resume, Skill Gap, Roadmap, Mentor, Interview, RAG, Calendar, Alerts)"]
        ApiClient["Axios Client (JWT Bearer Interceptor)"]
        BrowserAPIs["Web Media & Speech APIs (Camera, Mic, STT, TTS)"]
        Pages --> ApiClient
        Pages --> BrowserAPIs
    end

    subgraph Backend ["Backend (FastAPI + Pydantic v2)"]
        Middleware["CORS & SlowAPI Rate Limiter / Quotas / Circuit Breaker"]
        Routers["11 API Routers + Health Endpoints<br/>(/auth, /profile, /ai, /resume, /skill_gap, /roadmap, /interview, /rag, /progress, /learning, /chat)"]
        Services["Service Layer<br/>(Business Logic, Context Grounding, Hybrid RAG, Study Tracker)"]
        AI["AI Isolation Layer (app/services/ai)<br/>(AsyncOpenAI, JSON Sanitizer, Corrective Retry, Schema Validation)"]
        DB["Database Adapter (Motor + DNS SRV Fallback)"]
        Cache["In-Memory Offline Fallback Cache"]

        Middleware --> Routers --> Services
        Services --> AI
        Services --> DB
        DB -.->|On Disconnect| Cache
    end

    subgraph External ["External Services"]
        Qwen["Alibaba Cloud DashScope<br/>(qwen-plus & text-embedding-v3)"]
        Mongo["MongoDB Atlas"]
    end

    ApiClient -->|HTTPS / REST + JWT| Middleware
    AI -->|HTTPS + API Key| Qwen
    DB -->|MongoDB Wire + TLS| Mongo
```

### Key Architectural Patterns

- **4-Stage AI Output Pipeline:** Prompts with structured schemas -> `qwen-plus` (`enable_thinking: false`) -> lenient JSON extraction (`json_utils.py`) with corrective retry -> strict Pydantic v2 validation before persistence or response.
- **Hybrid RAG Retrieval:** Hierarchical markdown chunking + DashScope `text-embedding-v3` dense embeddings combined with corpus-wide BM25 via weighted Reciprocal Rank Fusion (0.7 vector / 0.3 keyword), confidence thresholding (`grounded`, `weak`, `no_context`), and inline `[n]` citations.
- **Resilience & Guardrails:** Automatic in-memory fallback when MongoDB is unavailable, `slowapi` rate limiting, daily AI usage quotas, login account lockout, and a global LLM circuit breaker.

---

## What Is Implemented

### Backend Modules (`backend/app`)

| Module | Route / Layer | Implemented Capabilities |
|---|---|---|
| **Authentication & Security** | `/api/auth` | Registration, login, `/me` profile, `bcrypt` password hashing, HS256 JWT tokens, `get_current_user` dependency, and login lockout protection. |
| **Career Profile** | `/api/profile` | Single-profile-per-user CRUD (`GET`, `POST`, `PUT`) for education, university, experience level, target role, career goal, and baseline skills. |
| **Resume Analyzer** | `/api/resume` | PDF magic-byte and size validation, text extraction via PyMuPDF (`fitz`), and structured AI scoring (0–100), strengths, weaknesses, and extracted sections. |
| **Skill Gap Analysis** | `/api/analyze-gap` | Compares profile and resume skills against a target job description, grounded with RAG career rubrics, returning match score and missing technical/soft skills. |
| **Learning Roadmap** | `/api/roadmap` | Generates phased, time-boxed roadmaps with tasks, milestones, resources, and RAG source references; supports persistent task completion toggling. |
| **Skill Assessments, Study Calendar & Alerts** | `/api/learning` | 3-question task verification quizzes (server-side answer validation, passing `>= 2/3` unlocks verified skills), timezone-aware daily study logging & streaks, weekly preferences, and inactivity/milestone/quiz alerts. |
| **AI Career Mentor** | `/api/chat` | Multi-turn conversational mentor grounded in user profile, latest resume, and RAG context, with bounded conversation history and anti-leakage guardrails. |
| **AI Mock Interview** | `/api/interview` | Generates technical, behavioral, and situational questions with hints; evaluates submitted answers using STAR rubrics, benchmark answers, and grounded rubric sources. |
| **RAG Knowledge Base** | `/api/rag` | Built-in global career knowledge seeding + user document ingestion, vector/BM25 hybrid search (`query` mode), and cited grounded Q&A (`chat` mode) with refusal on missing context. |
| **Progress Dashboard** | `/api/progress` | Aggregates profile completeness, resume score, roadmap completion/verification, and interview performance into readiness metrics and prioritized next steps. |
| **Health & AI Diagnostics** | `/api/health`, `/api/ai` | Cold-start `/ping`, database connectivity/mode status, authenticated connection diagnostics, and Qwen connectivity test endpoint. |

### Frontend Pages (`frontend/src/pages`)

| Page | Implemented UI & Functionality |
|---|---|
| **Landing, Login & Register** | Public landing page, session-restoration handling (including cold-start wakeup notice), and JWT-authenticated login/registration forms. |
| **Progress Dashboard** | Unified readiness cockpit displaying weighted scores, module completion status, and next-step actions. |
| **Profile** | Career profile creation and editing form. |
| **Resume Analyzer** | Drag-and-drop PDF upload, ATS readiness gauge, and structured feedback breakdown. |
| **Skill Gap** | Auto-fills from profile/resume, compares against job descriptions, and bridges directly to roadmap generation. |
| **Roadmap** | Phased milestone view with task checkboxes, progress tracking, source references, and interactive skill verification quizzes. |
| **Study Calendar & Learning Alerts** | Monthly study activity logging, streak/weekly target tracking, preferences, and alert inbox with read-state management. |
| **Career Mentor** | Multi-turn markdown chat interface with profile/resume/RAG-grounded guidance and source citations. |
| **Mock Interview** | Video/voice/text interview lobby, browser camera/mic preview, Web Speech API dictation, TTS read-aloud, and detailed STAR scorecards. |
| **RAG Knowledge Base** | Knowledge base stats, document upload/management, search-only retrieval inspection, and cited RAG chat. |
