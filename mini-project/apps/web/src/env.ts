import { z } from 'zod';

/** Mọi biến môi trường phía web đều qua Zod. Chỉ biến VITE_* mới vào bundle, nên không đặt secret ở đây. */
const WebEnv = z
  .object({
    MODE: z.string(),
    VITE_API_URL: z.url().default('http://localhost:8080'),
    VITE_AUTH_MODE: z.enum(['firebase', 'stub']).default('firebase'),
    VITE_FIREBASE_API_KEY: z.string().optional(),
    VITE_FIREBASE_AUTH_DOMAIN: z.string().optional(),
    VITE_FIREBASE_PROJECT_ID: z.string().optional(),
    VITE_FIREBASE_APP_ID: z.string().optional(),
    VITE_PUSHER_KEY: z.string().optional(),
    VITE_PUSHER_CLUSTER: z.string().default('ap1'),
    VITE_SENTRY_DSN: z.url().optional().or(z.literal('')),
    VITE_TRACK_A_TITLE: z.string().min(3).max(80).default('Hồ sơ cộng đồng'),
    VITE_CLOUDINARY_UPLOAD_BASE: z.url().default('https://api.cloudinary.com/v1_1'),
  })
  .refine((e) => e.VITE_AUTH_MODE === 'stub' || (e.VITE_FIREBASE_API_KEY && e.VITE_FIREBASE_PROJECT_ID), {
    message: 'Thiếu VITE_FIREBASE_API_KEY/VITE_FIREBASE_PROJECT_ID (hoặc đặt VITE_AUTH_MODE=stub khi chạy thử trên máy)',
  })
  .refine((e) => !(e.MODE === 'production' && e.VITE_AUTH_MODE === 'stub'), { message: 'Không được build production với VITE_AUTH_MODE=stub' });

export const env = WebEnv.parse(import.meta.env);
export type WebEnvType = z.infer<typeof WebEnv>;
