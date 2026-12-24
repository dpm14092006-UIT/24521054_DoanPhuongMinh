import { z } from 'zod';

// Public client config, validated at startup. Missing Firebase/Pusher values switch the UI to read-only
// mode with a visible message instead of crashing.
const ClientEnvSchema = z.object({
  VITE_API_BASE_URL: z.union([z.literal(''), z.url()]).default('').transform((v) => v.replace(/\/+$/, '')),
  VITE_FIREBASE_API_KEY: z.string().default(''),
  VITE_FIREBASE_AUTH_DOMAIN: z.string().default(''),
  VITE_FIREBASE_PROJECT_ID: z.string().default(''),
  VITE_FIREBASE_APP_ID: z.string().default(''),
  VITE_PUSHER_KEY: z.string().default(''),
  VITE_PUSHER_CLUSTER: z.string().default('ap1'),
});
export type ClientEnv = z.infer<typeof ClientEnvSchema>;

export function readClientEnv(source: Record<string, unknown>): ClientEnv {
  return ClientEnvSchema.parse(source);
}

export const hasFirebase = (env: ClientEnv) => Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID);
export const hasPusher = (env: ClientEnv) => Boolean(env.VITE_PUSHER_KEY);
