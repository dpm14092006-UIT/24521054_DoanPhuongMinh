import { z } from 'zod';

// Biến môi trường được kiểm tra bằng Zod ngay khi khởi động: thiếu là dừng, không chạy nửa vời.
const Env = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(8080),
    MONGODB_URI: z.string().startsWith('mongodb'),
    CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:4173'),
    AUTH_MODE: z.enum(['firebase', 'stub']).default('firebase'),
    FIREBASE_PROJECT_ID: z.string().optional(),
    FIREBASE_CLIENT_EMAIL: z.string().optional(),
    FIREBASE_PRIVATE_KEY: z.string().optional(),
    CLOUDINARY_CLOUD_NAME: z.string().min(1),
    CLOUDINARY_API_KEY: z.string().min(1),
    CLOUDINARY_API_SECRET: z.string().min(1),
    PUSHER_APP_ID: z.string().optional(),
    PUSHER_KEY: z.string().optional(),
    PUSHER_SECRET: z.string().optional(),
    PUSHER_CLUSTER: z.string().optional(),
  })
  .refine((e) => !(e.NODE_ENV === 'production' && e.AUTH_MODE === 'stub'), {
    message: 'AUTH_MODE=stub chỉ dùng khi chạy thử trên máy, không được bật ở production',
  })
  .refine((e) => e.AUTH_MODE === 'stub' || e.FIREBASE_PROJECT_ID, {
    message: 'Thiếu FIREBASE_PROJECT_ID',
  })
  .refine((e) => !e.FIREBASE_CLIENT_EMAIL === !e.FIREBASE_PRIVATE_KEY, {
    message: 'FIREBASE_CLIENT_EMAIL và FIREBASE_PRIVATE_KEY phải đi cùng nhau (hoặc bỏ trống cả hai)',
  });

export type Env = z.infer<typeof Env>;
export const loadEnv = (raw: NodeJS.ProcessEnv = process.env): Env => Env.parse(raw);
