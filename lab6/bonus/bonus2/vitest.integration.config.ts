import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['apps/api/test/*.integration.ts'], testTimeout: 30000, hookTimeout: 30000,
    env: {
      DATABASE_URL: 'postgresql://postgres@127.0.0.1:55432/lab6_bonus2_test',
      MONGODB_URI: 'mongodb://127.0.0.1:57017/lab6_bonus2_test?replicaSet=lab6&directConnection=true',
      REDIS_URL: 'redis://127.0.0.1:56379',
    },
  },
});
