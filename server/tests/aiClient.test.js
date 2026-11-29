import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import express from 'express';
import { ObjectId } from 'mongodb';
import request from 'supertest';
import { createAiServiceClient } from '../src/clients/aiServiceClient.js';
import { createAiController } from '../src/controllers/ai.controller.js';
import { correlationIdMiddleware } from '../src/middleware/correlationId.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { createAiIntegrationRouter } from '../src/routes/ai.routes.js';
import { aiTestResponseSchema } from '../src/schemas/ai.schemas.js';
import { redactSensitive } from '../src/utils/logger.js';

describe('AI service client, correlation logging, and error handling', () => {
  const userId = new ObjectId().toHexString();

  function buildTestApp(aiClient, authenticated = true) {
    const app = express();
    app.use(correlationIdMiddleware);
    app.use(express.json());
    const authMw = (req, _res, next) => {
      if (!authenticated) {
        return resUnauthorized(next);
      }
      req.authUser = { id: userId, clerkUserId: 'user_clerk_1' };
      next();
    };
    const controller = createAiController(aiClient);
    app.use('/api', createAiIntegrationRouter({ authMiddleware: authMw, controller }));
    app.use(errorHandler);
    return app;
  }

  function resUnauthorized(next) {
    const err = new Error('Not authenticated');
    err.status = 401;
    next(err);
  }

  it('forwards X-Internal-Service-Key, X-User-Id, and X-Request-Id and validates response', async () => {
    let capturedHeaders = null;
    const client = createAiServiceClient({
      baseUrl: 'http://internal-ai:8000',
      serviceSecret: 'super-secret-key',
      fetchFn: async (_url, init) => {
        capturedHeaders = init.headers;
        return new Response(
          JSON.stringify({ success: true, message: 'Ready', model: 'qwen-plus' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      },
    });

    const app = buildTestApp(client, true);
    const res = await request(app)
      .post('/api/ai/test')
      .set('X-Request-Id', 'corr-123')
      .send({ message: 'hello' });

    assert.equal(res.status, 200);
    assert.equal(res.headers['x-request-id'], 'corr-123');
    assert.equal(res.body.model, 'qwen-plus');
    assert.equal(capturedHeaders['X-Internal-Service-Key'], 'super-secret-key');
    assert.equal(capturedHeaders['X-User-Id'], userId);
    assert.equal(capturedHeaders['X-Request-Id'], 'corr-123');
  });

  it('maps unavailable, timeout, provider 502, rate limit 429, and invalid schema errors', async () => {
    // 1. Unavailable (network error)
    const unavailableClient = createAiServiceClient({
      baseUrl: 'http://internal-ai:8000',
      serviceSecret: 'sec',
      fetchFn: async () => {
        throw new Error('ECONNREFUSED');
      },
    });
    await assert.rejects(
      () => unavailableClient.request('/internal/ai/test', { userId, body: { message: 'hi' } }),
      (err) => err.statusCode === 503 && /unavailable/i.test(err.message)
    );

    // 2. Timeout
    const timeoutClient = createAiServiceClient({
      baseUrl: 'http://internal-ai:8000',
      serviceSecret: 'sec',
      fetchFn: async () => {
        const e = new Error('Timed out');
        e.name = 'TimeoutError';
        throw e;
      },
    });
    await assert.rejects(
      () => timeoutClient.request('/internal/ai/test', { userId, body: { message: 'hi' } }),
      (err) => err.statusCode === 504 && /timed out/i.test(err.message)
    );

    // 3. Model provider 502
    const providerErrClient = createAiServiceClient({
      baseUrl: 'http://internal-ai:8000',
      serviceSecret: 'sec',
      fetchFn: async () =>
        new Response(JSON.stringify({ detail: 'Qwen provider error' }), { status: 502 }),
    });
    await assert.rejects(
      () => providerErrClient.request('/internal/ai/test', { userId, body: { message: 'hi' } }),
      (err) => err.statusCode === 502 && err.message === 'Qwen provider error'
    );

    // 4. Rate limit 429
    const rateLimitClient = createAiServiceClient({
      baseUrl: 'http://internal-ai:8000',
      serviceSecret: 'sec',
      fetchFn: async () =>
        new Response(
          JSON.stringify({ detail: 'Daily AI usage limit reached', reset_at: '2026-11-30T00:00:00Z' }),
          { status: 429, headers: { 'Retry-After': '45' } }
        ),
    });
    await assert.rejects(
      () => rateLimitClient.request('/internal/ai/test', { userId, body: { message: 'hi' } }),
      (err) => err.statusCode === 429 && err.retryAfter === 45
    );

    // 5. Invalid response contract
    const invalidContractClient = createAiServiceClient({
      baseUrl: 'http://internal-ai:8000',
      serviceSecret: 'sec',
      fetchFn: async () => new Response(JSON.stringify({ wrong: 'shape' }), { status: 200 }),
    });
    await assert.rejects(
      () =>
        invalidContractClient.request('/internal/ai/test', {
          userId,
          body: { message: 'hi' },
          responseSchema: aiTestResponseSchema,
        }),
      (err) => err.statusCode === 502 && /invalid response contract/i.test(err.message)
    );
  });

  it('rejects unauthenticated callers before forwarding to FastAPI', async () => {
    let called = false;
    const client = createAiServiceClient({
      fetchFn: async () => {
        called = true;
        return new Response('{}', { status: 200 });
      },
    });
    const app = buildTestApp(client, false);
    const res = await request(app).post('/api/ai/test').send({ message: 'hi' });
    assert.equal(res.status, 401);
    assert.equal(called, false);
  });

  it('redacts sensitive resume data, tokens, and API keys from logs', () => {
    const sanitized = redactSensitive({
      correlationId: 'abc',
      authorization: 'Bearer secret-jwt',
      'x-internal-service-key': 'internal-sec',
      resume_data: 'John Doe SSN 123-45-6789',
      api_key: 'sk-12345',
      nested: { content: 'Private doc text', safe: 'ok' },
    });

    assert.equal(sanitized.correlationId, 'abc');
    assert.equal(sanitized.authorization, '[REDACTED]');
    assert.equal(sanitized['x-internal-service-key'], '[REDACTED]');
    assert.equal(sanitized.resume_data, '[REDACTED]');
    assert.equal(sanitized.api_key, '[REDACTED]');
    assert.equal(sanitized.nested.content, '[REDACTED]');
    assert.equal(sanitized.nested.safe, 'ok');
  });

  it('validates PDF extension and %PDF magic bytes before forwarding to FastAPI', async () => {
    let forwarded = false;
    const client = createAiServiceClient({
      fetchFn: async () => {
        forwarded = true;
        return new Response('{}', { status: 200 });
      },
    });
    const app = buildTestApp(client, true);

    const nonPdfExt = await request(app)
      .post('/api/resume/analyze')
      .attach('file', Buffer.from('%PDF-1.4'), 'malware.exe');
    assert.equal(nonPdfExt.status, 400);
    assert.equal(forwarded, false);

    const badMagic = await request(app)
      .post('/api/resume/analyze')
      .attach('file', Buffer.from('NOT_A_PDF'), 'fake.pdf');
    assert.equal(badMagic.status, 400);
    assert.equal(forwarded, false);
  });

  it('forwards valid PDF multipart FormData with internal auth headers to FastAPI', async () => {
    let capturedHeaders = null;
    let capturedBody = null;
    const validResponse = {
      id: '6b0bbf10f7f142b8ea521c21',
      user_id: '6b0bbd23026482009b93f2c0',
      filename: 'resume.pdf',
      extracted_text_length: 112,
      analysis: {
        score: 78,
        summary: 'Strong early-career profile.',
        strengths: ['Python'],
        weaknesses: ['Limited metrics'],
        missing_info: [],
        improvements: ['Add impact metrics'],
        skills_detected: ['Python', 'React'],
        sections: {
          education: [],
          experience: [],
          projects: [],
          certifications: [],
        },
      },
      analyzed_at: '2026-11-29T05:58:40Z',
      model: 'qwen3.7-plus',
    };

    const client = createAiServiceClient({
      baseUrl: 'http://internal-ai:8000',
      serviceSecret: 'test-secret',
      fetchFn: async (_url, init) => {
        capturedHeaders = init.headers;
        capturedBody = init.body;
        return new Response(JSON.stringify(validResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    });
    const app = buildTestApp(client, true);

    const res = await request(app)
      .post('/api/resume/analyze')
      .attach('file', Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj'), 'resume.pdf');

    assert.equal(res.status, 200);
    assert.equal(res.body.filename, 'resume.pdf');
    assert.equal(capturedHeaders['X-Internal-Service-Key'], 'test-secret');
    assert.match(capturedHeaders['X-User-Id'], /^[0-9a-f]{24}$/);
    assert.equal(capturedHeaders['Content-Type'], undefined);
    assert.ok(capturedBody instanceof FormData);
    const forwardedFile = capturedBody.get('file');
    assert.ok(forwardedFile);
    assert.equal(forwardedFile.name, 'resume.pdf');
  });

  it('enforces Express gateway rate limiting with 429 and Retry-After', async () => {
    const { createRateLimiter } = await import('../src/middleware/rateLimit.js');
    const app = express();
    app.use(createRateLimiter({ windowMs: 60_000, maxRequests: 2, enabled: true }));
    app.get('/ping', (_req, res) => res.json({ ok: true }));
    app.use(errorHandler);

    assert.equal((await request(app).get('/ping')).status, 200);
    assert.equal((await request(app).get('/ping')).status, 200);
    const limited = await request(app).get('/ping');
    assert.equal(limited.status, 429);
    assert.ok(limited.headers['retry-after']);
  });

  it('triggers non-blocking Python wake-up ping without failing when AI service is unreachable', async () => {
    const { createHealthService } = await import('../src/services/health.service.js');
    const { createDatabaseManager } = await import('../src/config/database.js');
    let pingedUrl = null;
    const failingAiClient = createAiServiceClient({
      baseUrl: 'http://cold-python:8000',
      fetchFn: async (url) => {
        pingedUrl = url;
        throw new Error('ECONNREFUSED');
      },
    });
    const db = createDatabaseManager({ uri: '', dbName: 'careerpilot_ai' });
    const svc = createHealthService(db, failingAiClient);

    assert.deepEqual(svc.getPingStatus(), { ok: true });
    assert.equal(pingedUrl, 'http://cold-python:8000/health/ping');

    const health = await svc.getHealthStatus();
    assert.equal(health.status, 'ok');
    assert.equal(health.ai_service, 'unreachable');
  });

  it('forwards /api/analyze-gap and accepts FastAPI SkillGapResponse without model', async () => {
    const validGapResponse = {
      id: '6b0c29282884e95e455757be',
      user_id: '6b0bbd23026482009b93f2c0',
      target_role: 'Senior Backend Engineer',
      target_job_description: 'Python, FastAPI, Docker, PostgreSQL',
      analysis: {
        summary: 'Strong Python foundation; missing containerization.',
        missing_technical_skills: ['Docker', 'PostgreSQL'],
        missing_soft_skills: ['System Design'],
        required_proficiencies: [
          { area: 'backend', skills: ['Python', 'FastAPI'] },
        ],
        match_score: 62,
      },
      sources: [],
      created_at: '2026-11-29T13:31:21Z',
    };

    const client = createAiServiceClient({
      baseUrl: 'http://internal-ai:8000',
      serviceSecret: 'test-secret',
      fetchFn: async () =>
        new Response(JSON.stringify(validGapResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    });
    const app = buildTestApp(client, true);

    const res = await request(app)
      .post('/api/analyze-gap')
      .send({
        resume_data: 'Python, FastAPI',
        target_role: 'Senior Backend Engineer',
        target_job_description: 'Python, FastAPI, Docker, PostgreSQL',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.target_role, 'Senior Backend Engineer');
    assert.equal(res.body.analysis.match_score, 62);
  });
});
