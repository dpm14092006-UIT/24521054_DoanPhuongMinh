import { existsSync } from 'node:fs';
import { z } from 'zod';

// Server env contract, validated once at startup. Values are never printed (they may be secrets).
export const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5001),
  CLIENT_ORIGIN: z
    .string()
    .min(1)
    .transform((v) => v.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean))
    .pipe(z.array(z.url()).min(1)),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  GOOGLE_APPLICATION_CREDENTIALS: z
    .string()
    .min(1)
    .refine((p) => existsSync(p), 'service-account file not found at this path'),
  PUSHER_APP_ID: z.string().min(1),
  PUSHER_KEY: z.string().min(1),
  PUSHER_SECRET: z.string().min(1),
  PUSHER_CLUSTER: z.string().min(1),
  CLOUDINARY_CLOUD_NAME: z.string().regex(/^[a-z0-9_-]+$/i, 'invalid cloud name'),
  CLOUDINARY_API_KEY: z.string().regex(/^\d+$/, 'must be the numeric API key'),
  CLOUDINARY_API_SECRET: z.string().min(10),
});
export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): { ok: true; env: Env } | { ok: false; problems: string[] } {
  const parsed = EnvSchema.safeParse(source);
  if (parsed.success) return { ok: true, env: parsed.data };
  return { ok: false, problems: parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`) };
}
