import { z } from 'zod';

const reelId = z
  .string()
  // Ghi rõ A-F thay vì cờ /i: z.toJSONSchema() bỏ mất cờ /i nên pattern cho agent sẽ lệch
  .regex(/^[a-fA-F0-9]{24}$/, 'reelId phải là MongoDB ObjectId (24 ký tự hex)')
  .describe('The _id of an evidence reel, e.g. from GET /api/v2/reels');

// Input của 2 tool chỉ đọc
export const reelIdInput = z.object({ reelId }).strict();

// Input của tool ghi draftCommunityAppeal
export const appealInput = z
  .object({
    reelId,
    message: z
      .string()
      .min(20, 'Nội dung kháng nghị tối thiểu 20 ký tự')
      .max(500, 'Nội dung kháng nghị tối đa 500 ký tự')
      .describe('Appeal text written for the community, 20-500 characters'),
    verifiedData: z
      .object({
        fps: z.number().min(0).max(240),
        verticalRecoilDeg: z.number().min(0).max(90),
        syncOffsetMs: z.number().min(0).max(5000),
      })
      .strict()
      .describe('Telemetry copied from queryEvidenceTelemetry for this reel'),
  })
  .strict();

// Đổi schema Zod thành JSON Schema để khai báo inputSchema cho WebMCP
export function toInputSchema(schema) {
  const { $schema, ...jsonSchema } = z.toJSONSchema(schema);
  return jsonSchema;
}

// Kiểm tra input; sai thì ném lỗi dễ đọc (trình duyệt KHÔNG tự kiểm tra inputSchema)
export function parseOrThrow(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid input — ${detail}`);
  }
  return result.data;
}
