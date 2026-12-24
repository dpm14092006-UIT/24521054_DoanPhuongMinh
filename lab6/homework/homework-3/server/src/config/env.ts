// Zod-validated environment. The server refuses to start on a bad or unsafe config.
import { z } from 'zod';

const csv = z
  .string()
  .default('')
  .transform((s) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  );

const optional = z
  .string()
  .trim()
  .optional()
  .transform((s) => (s ? s : undefined));

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5003),
    CLIENT_ORIGIN: csv,
    TRACKED_TEAM: z.string().trim().min(2).max(40).default('Man Dan FC'),
    DATA_STORE: z.enum(['mongo', 'memory']).default('mongo'),
    MONGODB_URI: optional,
    SEED_DEMO: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    AUTH_MODE: z.enum(['firebase', 'dev']).default('firebase'),
    FIREBASE_PROJECT_ID: optional,
    ADMIN_UIDS: csv,
    PUSHER_APP_ID: optional,
    PUSHER_KEY: optional,
    PUSHER_SECRET: optional,
    PUSHER_CLUSTER: z.string().trim().default('ap1'),
    REACTION_TTL_HOURS: z.coerce.number().min(1).max(24 * 30).default(48),
    WRITE_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(10_000).default(60),
  })
  .superRefine((env, ctx) => {
    if (env.DATA_STORE === 'mongo' && !env.MONGODB_URI) {
      ctx.addIssue({ code: 'custom', path: ['MONGODB_URI'], message: 'Required when DATA_STORE=mongo' });
    }
    if (env.AUTH_MODE === 'firebase' && !env.FIREBASE_PROJECT_ID) {
      ctx.addIssue({
        code: 'custom',
        path: ['FIREBASE_PROJECT_ID'],
        message: 'Required when AUTH_MODE=firebase',
      });
    }
    // Dev tokens can never guard real data or a production deploy.
    if (env.AUTH_MODE === 'dev' && (env.NODE_ENV === 'production' || env.DATA_STORE !== 'memory')) {
      ctx.addIssue({
        code: 'custom',
        path: ['AUTH_MODE'],
        message: 'AUTH_MODE=dev is only allowed with DATA_STORE=memory outside production',
      });
    }
    if (env.SEED_DEMO && env.DATA_STORE !== 'memory') {
      ctx.addIssue({
        code: 'custom',
        path: ['SEED_DEMO'],
        message: 'SEED_DEMO only applies to DATA_STORE=memory; use npm run seed for MongoDB',
      });
    }
    const pusher = [env.PUSHER_APP_ID, env.PUSHER_KEY, env.PUSHER_SECRET];
    if (pusher.some(Boolean) && !pusher.every(Boolean)) {
      ctx.addIssue({
        code: 'custom',
        path: ['PUSHER_APP_ID'],
        message: 'Set PUSHER_APP_ID, PUSHER_KEY and PUSHER_SECRET together, or none of them',
      });
    }
  });

export type Env = z.output<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment:\n${lines.join('\n')}`);
  }
  return parsed.data;
}
