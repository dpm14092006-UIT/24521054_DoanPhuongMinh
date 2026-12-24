import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

let client: PrismaClient | undefined;

export function db(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    throw Object.assign(new Error('Chưa cấu hình DATABASE_URL'), { status: 503 });
  }
  client ??= new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  return client;
}
