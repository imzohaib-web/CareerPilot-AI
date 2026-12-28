import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { parseOrigins } from '../utils/origins.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEFAULT_ORIGINS =
  'http://localhost:5173,http://localhost:5174,http://localhost:5175,http://127.0.0.1:5173';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().trim().default(''),
  MONGODB_NAME: z.string().trim().min(1).default('careerpilot_ai'),
  FRONTEND_ORIGIN: z.string().default(DEFAULT_ORIGINS),
  PYTHON_AI_SERVICE_URL: z
    .string()
    .trim()
    .url('PYTHON_AI_SERVICE_URL must be a valid URL')
    .default('http://localhost:8000'),
  INTERNAL_SERVICE_SECRET: z.string().trim().default(''),
  AI_SERVICE_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300000).default(120000),
  RESUME_MAX_SIZE_MB: z.coerce.number().int().min(1).max(20).default(5),
  CLERK_PUBLISHABLE_KEY: z.string().trim().default(''),
  CLERK_SECRET_KEY: z.string().trim().default(''),
});

/**
 * Parse and validate environment variables.
 * Throws a descriptive error on invalid configuration.
 *
 * @param {Record<string, string | undefined>} [rawEnv]
 */
export function loadEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.') || 'env'}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const data = parsed.data;
  return Object.freeze({
    nodeEnv: data.NODE_ENV,
    isProduction: data.NODE_ENV === 'production',
    isTest: data.NODE_ENV === 'test',
    port: data.PORT,
    mongodbUri: data.MONGODB_URI,
    mongodbName: data.MONGODB_NAME,
    corsOrigins: parseOrigins(data.FRONTEND_ORIGIN),
    pythonAiServiceUrl: data.PYTHON_AI_SERVICE_URL.replace(/\/+$/, ''),
    internalServiceSecret: data.INTERNAL_SERVICE_SECRET,
    aiServiceTimeoutMs: data.AI_SERVICE_TIMEOUT_MS,
    resumeMaxSizeBytes: data.RESUME_MAX_SIZE_MB * 1024 * 1024,
    clerkPublishableKey: data.CLERK_PUBLISHABLE_KEY,
    clerkSecretKey: data.CLERK_SECRET_KEY,
  });
}

export const env = loadEnv();
