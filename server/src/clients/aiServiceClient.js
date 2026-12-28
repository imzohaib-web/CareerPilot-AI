import { env } from '../config/env.js';
import {
  BadGatewayError,
  BadRequestError,
  GatewayTimeoutError,
  NotFoundError,
  RateLimitError,
  ServiceUnavailableError,
} from '../utils/errors.js';
import { logger } from '../utils/logger.js';

/**
 * Map upstream FastAPI HTTP errors to sanitized Express AppErrors.
 * Never exposes internal URLs, secrets, or stack traces.
 */
function mapUpstreamError(status, detail, headers) {
  const safeDetail = typeof detail === 'string' && detail.trim() ? detail : undefined;

  if (status === 429) {
    const retryAfter = Number.parseInt(headers?.get?.('retry-after') || '60', 10) || 60;
    return new RateLimitError(
      safeDetail || 'AI rate limit reached. Please try again shortly.',
      retryAfter
    );
  }
  if (status === 400 || status === 422) {
    return new BadRequestError(safeDetail || 'Invalid request for AI service');
  }
  if (status === 404) {
    return new NotFoundError(safeDetail || 'Requested AI resource not found');
  }
  if (status === 503) {
    return new ServiceUnavailableError(safeDetail || 'AI service is currently unavailable');
  }
  if (status === 502) {
    return new BadGatewayError(safeDetail || 'AI model provider error');
  }
  return new BadGatewayError(safeDetail || 'Upstream AI service returned an error');
}

/**
 * Create a reusable HTTP client for the private Python FastAPI AI service.
 *
 * @param {object} [options]
 * @param {string} [options.baseUrl]
 * @param {string} [options.serviceSecret]
 * @param {number} [options.defaultTimeoutMs]
 * @param {typeof fetch} [options.fetchFn]
 */
export function createAiServiceClient(options = {}) {
  const baseUrl = (options.baseUrl ?? env.pythonAiServiceUrl).replace(/\/+$/, '');
  const serviceSecret = options.serviceSecret ?? env.internalServiceSecret;
  const defaultTimeoutMs = options.defaultTimeoutMs ?? env.aiServiceTimeoutMs;
  const fetchFn = options.fetchFn ?? globalThis.fetch;

  function buildHeaders({ userId, correlationId, isMultipart = false }) {
    const headers = {};
    if (!isMultipart) {
      headers['Content-Type'] = 'application/json';
    }
    if (serviceSecret) {
      headers['X-Internal-Service-Key'] = serviceSecret;
    }
    if (userId) {
      headers['X-User-Id'] = userId;
    }
    if (correlationId) {
      headers['X-Request-Id'] = correlationId;
    }
    return headers;
  }

  /**
   * Execute a synchronous JSON or multipart REST call to FastAPI and validate the response.
   *
   * @template T
   * @param {string} path
   * @param {object} [opts]
   * @param {'GET'|'POST'|'PUT'|'DELETE'} [opts.method='POST']
   * @param {string} [opts.userId]
   * @param {unknown} [opts.body]
   * @param {FormData} [opts.formData]
   * @param {string} [opts.correlationId]
   * @param {number} [opts.timeoutMs]
   * @param {import('zod').ZodType<T>} [opts.responseSchema]
   * @returns {Promise<T>}
   */
  async function request(path, opts = {}) {
    const method = opts.method ?? 'POST';
    const timeoutMs = opts.timeoutMs ?? defaultTimeoutMs;
    const isMultipart = opts.formData !== undefined;
    const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

    const startedAt = process.hrtime.bigint();
    logger.info('ai_service_request_start', {
      correlationId: opts.correlationId,
      method,
      path,
      userId: opts.userId,
    });

    let response;
    try {
      response = await fetchFn(url, {
        method,
        headers: buildHeaders({
          userId: opts.userId,
          correlationId: opts.correlationId,
          isMultipart,
        }),
        body: isMultipart
          ? opts.formData
          : opts.body !== undefined
            ? JSON.stringify(opts.body)
            : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      const errorCode = err?.cause?.code || err?.code;
      logger.error('ai_service_request_failed', {
        correlationId: opts.correlationId,
        path,
        durationMs: Math.round(durationMs * 100) / 100,
        reason: isTimeout ? 'timeout' : 'unavailable',
        errorName: err?.name || 'Error',
        ...(errorCode ? { errorCode } : {}),
      });
      if (isTimeout) {
        throw new GatewayTimeoutError('AI processing request timed out');
      }
      throw new ServiceUnavailableError('AI processing service is unavailable');
    }

    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;

    if (!response.ok) {
      let detail;
      let resetAt;
      try {
        const errJson = await response.json();
        detail = typeof errJson?.detail === 'string' ? errJson.detail : undefined;
        resetAt = errJson?.reset_at;
      } catch {
        // non-JSON error body
      }

      logger.warn('ai_service_upstream_error', {
        correlationId: opts.correlationId,
        path,
        status: response.status,
        durationMs: Math.round(durationMs * 100) / 100,
      });

      const mapped = mapUpstreamError(response.status, detail, response.headers);
      if (mapped instanceof RateLimitError && resetAt) {
        mapped.resetAt = resetAt;
      }
      throw mapped;
    }

    if (response.status === 204) {
      logger.info('ai_service_request_complete', {
        correlationId: opts.correlationId,
        path,
        status: 204,
        durationMs: Math.round(durationMs * 100) / 100,
      });
      return undefined;
    }

    let rawData;
    try {
      rawData = await response.json();
    } catch {
      logger.error('ai_service_invalid_json', {
        correlationId: opts.correlationId,
        path,
      });
      throw new BadGatewayError('Received invalid response from AI service');
    }

    if (opts.responseSchema) {
      const parsed = opts.responseSchema.safeParse(rawData);
      if (!parsed.success) {
        logger.error('ai_service_schema_mismatch', {
          correlationId: opts.correlationId,
          path,
          issueCount: parsed.error.issues.length,
        });
        throw new BadGatewayError('Received invalid response contract from AI service');
      }
      logger.info('ai_service_request_complete', {
        correlationId: opts.correlationId,
        path,
        status: response.status,
        durationMs: Math.round(durationMs * 100) / 100,
      });
      return parsed.data;
    }

    logger.info('ai_service_request_complete', {
      correlationId: opts.correlationId,
      path,
      status: response.status,
      durationMs: Math.round(durationMs * 100) / 100,
    });
    return rawData;
  }

  /**
   * Proxy an SSE stream from FastAPI directly to the Express response.
   */
  async function streamSse(path, opts) {
    const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const timeoutMs = opts.timeoutMs ?? defaultTimeoutMs;
    const controller = new AbortController();

    const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
    const onClientClose = () => controller.abort(new Error('client_closed'));
    opts.req?.on?.('close', onClientClose);

    let upstream;
    try {
      upstream = await fetchFn(url, {
        method: 'POST',
        headers: {
          ...buildHeaders({
            userId: opts.userId,
            correlationId: opts.correlationId,
          }),
          Accept: 'text/event-stream',
        },
        body: JSON.stringify(opts.body),
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      opts.req?.off?.('close', onClientClose);
      const errorCode = err?.cause?.code || err?.code;
      const isTimeout = err?.name === 'AbortError' && err?.message !== 'client_closed';
      logger.error('ai_service_stream_failed', {
        correlationId: opts.correlationId,
        path,
        reason: isTimeout ? 'timeout' : 'unavailable',
        errorName: err?.name || 'Error',
        ...(errorCode ? { errorCode } : {}),
      });
      if (err?.name === 'AbortError') {
        throw new GatewayTimeoutError('AI streaming request timed out');
      }
      throw new ServiceUnavailableError('AI processing service is unavailable');
    }

    if (!upstream.ok || !upstream.body) {
      clearTimeout(timer);
      opts.req?.off?.('close', onClientClose);
      let detail;
      try {
        const errJson = await upstream.json();
        detail = errJson?.detail;
      } catch {
        // ignore
      }
      throw mapUpstreamError(upstream.status || 502, detail, upstream.headers);
    }

    opts.res.status(200);
    opts.res.setHeader('Content-Type', 'text/event-stream');
    opts.res.setHeader('Cache-Control', 'no-cache, no-transform');
    opts.res.setHeader('Connection', 'keep-alive');
    opts.res.setHeader('X-Accel-Buffering', 'no');
    opts.res.flushHeaders?.();

    const reader = upstream.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        opts.res.write(Buffer.from(value));
      }
    } finally {
      clearTimeout(timer);
      opts.req?.off?.('close', onClientClose);
      reader.releaseLock();
      if (!opts.res.writableEnded) {
        opts.res.end();
      }
    }
  }

  async function checkHealth(correlationId) {
    try {
      const data = await request('/health', {
        method: 'GET',
        correlationId,
        timeoutMs: 3000,
      });
      return { reachable: true, aiConfigured: Boolean(data?.ai_configured) };
    } catch {
      return { reachable: false, aiConfigured: false };
    }
  }

  function wakeUpPing() {
    try {
      const url = `${baseUrl}/health/ping`;
      void Promise.resolve(
        fetchFn(url, {
          method: 'GET',
          signal: AbortSignal.timeout(2000),
        })
      ).catch(() => {});
    } catch {
      // Fire-and-forget wake-up must never throw or block Express health checks
    }
  }

  return {
    request,
    streamSse,
    checkHealth,
    wakeUpPing,
  };
}

export const aiServiceClient = createAiServiceClient();
