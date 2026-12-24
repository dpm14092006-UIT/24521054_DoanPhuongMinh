// Zod-validated build-time config. A wrong VITE_* value fails loudly at start-up.
import { z } from 'zod';

const blankToUndefined = z
  .string()
  .optional()
  .transform((v) => (v?.trim() ? v.trim() : undefined));

export const clientEnvSchema = z.object({
  VITE_API_BASE_URL: z
    .url()
    .default('http://localhost:5003')
    .transform((u) => u.replace(/\/+$/, '')),
  VITE_PUSHER_KEY: blankToUndefined,
  VITE_PUSHER_CLUSTER: z.string().default('ap1'),
  VITE_POLL_MS: z.coerce.number().int().min(500).max(300_000).default(15_000),
  VITE_FIREBASE_API_KEY: blankToUndefined,
  VITE_FIREBASE_AUTH_DOMAIN: blankToUndefined,
  VITE_FIREBASE_PROJECT_ID: blankToUndefined,
  VITE_FIREBASE_APP_ID: blankToUndefined,
  VITE_SENTRY_DSN: blankToUndefined,
  VITE_SENTRY_ENVIRONMENT: z.string().default('development'),
  VITE_SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(1),
  VITE_DEV_AUTH: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

export type ClientEnv = z.output<typeof clientEnvSchema>;

export function parseClientEnv(source: Record<string, unknown>): ClientEnv {
  return clientEnvSchema.parse(source);
}

export const env: ClientEnv = parseClientEnv(import.meta.env);
