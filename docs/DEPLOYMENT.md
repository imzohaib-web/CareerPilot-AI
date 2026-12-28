# CareerPilot AI — Production Deployment & Rollback Guide

This guide covers deploying the hybrid CareerPilot AI architecture on free-tier infrastructure:

```text
React + Clerk (Vercel)
   │  HTTPS + Clerk Session JWT
   ▼
Node.js + Express (Render Free Web Service: careerpilot-express)
   │  HTTPS + X-Internal-Service-Key + X-User-Id
   ▼
Python + FastAPI (Render Free Web Service: careerpilot-ai)
   │
   ├── MongoDB Atlas (Shared Cluster)
   └── Alibaba Cloud DashScope (qwen-plus & text-embedding-v3)
```

---

## 1. Prerequisites & External Accounts

1. **MongoDB Atlas:**
   - Cluster running with database `careerpilot_ai`.
   - Dedicated database user with `readWrite` role on `careerpilot_ai` (least privilege).
   - Network Access configured (on Render free tier, outbound IPs are dynamic, so allow `0.0.0.0/0` with strong credentials + TLS, or restrict to Render's static outbound IPs if upgraded).
   - Atlas Vector Search index named `rag_chunks_vector` on collection `rag_chunks` (1024 dimensions, `cosine`, filter fields: `scope`, `user_id`, `category`, `document_id`).
2. **Clerk Production Instance:**
   - Enable **Google OAuth** under *Social Connections*.
   - Add your Vercel production URL (`https://<your-app>.vercel.app`) to **Domains / Allowed Origins** and **Redirect URLs** (`/login`, `/register`, `/dashboard`).
   - Copy `pk_live_...` (`CLERK_PUBLISHABLE_KEY`) and `sk_live_...` (`CLERK_SECRET_KEY`).
3. **Alibaba Cloud Model Studio (DashScope):**
   - Obtain production `ALIBABA_CLOUD_API_KEY` and workspace base URL (`ALIBABA_CLOUD_BASE_URL`).
4. **Internal Shared Secret:**
   - Generate a 256-bit secret:
     ```bash
     python -c "import secrets; print(secrets.token_urlsafe(48))"
     ```
   - This exact value must be set as `INTERNAL_SERVICE_SECRET` in **both** `careerpilot-express` and `careerpilot-ai`.

---

## 2. Step-by-Step Deployment

### Step 1: Deploy Render Services (`render.yaml`)
1. Push your repository to GitHub and connect it to **Render → Blueprints** (or create two Web Services manually using `render.yaml`).
2. **`careerpilot-ai` (Python FastAPI AI Service):**
   - Root Directory: `backend`
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Health Check Path: `/health`
   - Set secret env vars in Render Dashboard:
     - `MONGODB_URI`, `INTERNAL_SERVICE_SECRET`, `ALIBABA_CLOUD_API_KEY`, `ALIBABA_CLOUD_BASE_URL`
   - Verify readiness after deploy: `GET https://<careerpilot-ai>.onrender.com/ready` returns `{"ready": true, ...}`.
   - Verify protection: `POST https://<careerpilot-ai>.onrender.com/internal/ai/test` without `X-Internal-Service-Key` returns `401`.
3. **`careerpilot-express` (Node.js Primary Backend):**
   - Root Directory: `server`
   - Build Command: `npm ci --omit=dev`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
   - Set secret env vars in Render Dashboard:
     - `MONGODB_URI`
     - `FRONTEND_ORIGIN` = `https://<your-app>.vercel.app`
     - `CLERK_PUBLISHABLE_KEY` (`pk_live_...`)
     - `CLERK_SECRET_KEY` (`sk_live_...`)
     - `PYTHON_AI_SERVICE_URL` = `https://<careerpilot-ai>.onrender.com`
     - `INTERNAL_SERVICE_SECRET` (exact match with `careerpilot-ai`)
   - Verify health: `GET https://<careerpilot-express>.onrender.com/api/health` returns `{"status":"ok","database":"connected","storage_mode":"mongodb","ai_service":"reachable"}`.

### Step 2: Deploy Vercel Frontend (`frontend/`)
1. Connect repository to **Vercel** with Root Directory `frontend`.
2. Build Command: `npm run build`, Output Directory: `dist`.
3. Set Environment Variables in Vercel Dashboard:
   - `VITE_API_BASE_URL` = `https://<careerpilot-express>.onrender.com`
   - `VITE_CLERK_PUBLISHABLE_KEY` = `pk_live_...`
4. `frontend/vercel.json` enforces SPA rewrites (`/(.*) -> /index.html`) and security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`).

---

## 3. Cold-Start & Timeout Behavior

- On initial page load, the frontend fires a non-blocking `GET /api/health/ping` to Express, which immediately triggers a non-blocking `GET /health/ping` to Python so both Render free-tier services wake in parallel.
- `AuthContext` shows `"Waking up the demo server. This can take up to a minute."` if `/api/users/me` takes > 4 seconds, with a 70s per-attempt timeout and up to 3 retries.
- `AI_SERVICE_TIMEOUT_MS` defaults to `120000` ms (120s) on Express to accommodate Python cold starts plus Qwen structured JSON generation.

---

## 4. Render Free-Tier Limitations

- **Spin-down after 15 minutes of inactivity:** Both `careerpilot-express` and `careerpilot-ai` sleep when idle; first request after sleep may take 30–60s.
- **No Private Networking (`type: pserv`) on Free Tier:** `careerpilot-ai` runs as a `type: web` service; security relies on `INTERNAL_SERVICE_SECRET` (`X-Internal-Service-Key`) on all `/internal/*` endpoints.
- **Single-process in-memory rate-limit/BM25 state:** Horizontal scaling requires upgrading and setting `RATE_LIMIT_STORAGE_URI` to Redis.

---

## 5. Rollback Procedure

1. **Frontend (Vercel):** In Vercel Dashboard → *Deployments*, select the previous stable deployment and click **Promote to Production**.
2. **Express & FastAPI (Render):** In Render Dashboard → *Events / Deploys* for `careerpilot-express` and `careerpilot-ai`, click **Rollback** to the previous passing commit/deploy.
3. **Database (MongoDB Atlas):** No destructive migrations are performed (`users.clerkUserId` uses a sparse unique index); existing data remains backward-compatible across rollbacks.
