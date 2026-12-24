// Hợp đồng dữ liệu dùng chung giữa apps/web và apps/api (slide 23, 42).
// Mọi dữ liệu đi qua mạng đều được parse bằng Zod ở cả hai đầu.
import { z } from 'zod';

export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedMime = (typeof ALLOWED_MIME)[number];
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_CAPTION = 280;

const ObjectId = z.string().regex(/^[a-f0-9]{24}$/i, 'ObjectId không hợp lệ');

/** URL ảnh chỉ được trỏ về CDN của Cloudinary, không nhận URL bất kỳ. */
export const CloudinaryUrl = z
  .url({ protocol: /^https$/ })
  .refine((u) => new URL(u).hostname === 'res.cloudinary.com', 'Ảnh phải nằm trên res.cloudinary.com');

export const PostSchema = z.object({
  _id: ObjectId,
  authorUid: z.string().min(1),
  username: z.string().min(1).max(60),
  caption: z.string().min(1).max(MAX_CAPTION),
  mediaUrl: CloudinaryUrl,
  track: z.enum(['A', 'B']),
  clientRequestId: z.uuid(),
  createdAt: z.iso.datetime(),
});
export type Post = z.infer<typeof PostSchema>;
export const PostListSchema = z.array(PostSchema);


/** Form tạo bài: dùng chung cho kiểm tra trên trình duyệt và trên server. */
export const CreatePostSchema = z.object({
  caption: z.string().trim().min(3, 'Chú thích cần ít nhất 3 ký tự').max(MAX_CAPTION, `Tối đa ${MAX_CAPTION} ký tự`),
  mediaUrl: CloudinaryUrl,
  track: z.enum(['A', 'B']),
  clientRequestId: z.uuid(),
});
export type CreatePost = z.infer<typeof CreatePostSchema>;

/** Chủ bài chỉ được sửa chú thích; ảnh, tác giả và chủ đề giữ nguyên. */
export const UpdatePostSchema = CreatePostSchema.pick({ caption: true }).strict();
export const PostRefSchema = z.object({ _id: ObjectId });

export const SignRequestSchema = z.object({
  mimeType: z.enum(ALLOWED_MIME),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
});
export type SignRequest = z.infer<typeof SignRequestSchema>;

/** Tham số ký của Cloudinary signed direct upload (slide 30). Không bao giờ chứa API secret. */
export const SignResponseSchema = z.object({
  signature: z.string().regex(/^[a-f0-9]{40}$/),
  timestamp: z.number().int(),
  folder: z.string(),
  apiKey: z.string().min(1),
  cloudName: z.string().min(1),
  allowedFormats: z.string(),
  ttl: z.literal(3600),
});
export type SignResponse = z.infer<typeof SignResponseSchema>;

/** Phản hồi của Cloudinary sau khi trình duyệt tải ảnh thẳng lên. */
export const CloudinaryUploadSchema = z.object({
  secure_url: CloudinaryUrl,
  public_id: z.string(),
  bytes: z.number(),
  format: z.string(),
});

export const PetitionSchema = z.object({
  _id: z.string(),
  title: z.string(),
  count: z.number().int().nonnegative(),
  goal: z.number().int().positive(),
  signedByMe: z.boolean().optional(),
});
export type Petition = z.infer<typeof PetitionSchema>;

export const DossierSchema = z.object({
  _id: z.string().regex(/^[a-z0-9-]{3,60}$/),
  title: z.string(),
  summary: z.string(),
  isSample: z.boolean(),
  sections: z.array(z.object({ heading: z.string(), body: z.string(), sourceNote: z.string() })),
  petitionId: z.string(),
});
export type Dossier = z.infer<typeof DossierSchema>;
export const DossierListSchema = z.array(DossierSchema.pick({ _id: true, title: true, summary: true, isSample: true }));

export const MatchSchema = z.object({
  round: z.number().int().positive(),
  opponent: z.string(),
  goalsFor: z.number().int().nonnegative(),
  goalsAgainst: z.number().int().nonnegative(),
  playedAt: z.iso.date(),
});
export type Match = z.infer<typeof MatchSchema>;

export const TableRowSchema = z.object({
  team: z.string(),
  played: z.number().int().nonnegative(),
  points: z.number().int(),
  goalDiff: z.number().int(),
});
export type TableRow = z.infer<typeof TableRowSchema>;

export const ReactionSchema = z.object({ _id: z.string(), author: z.string(), text: z.string().max(200), createdAt: z.iso.datetime() });
/** Gửi lại cùng clientRequestId thì server trả { duplicate: true }. */
export const ReactionResultSchema = z.union([ReactionSchema, z.object({ duplicate: z.literal(true) })]);

export const StreakSchema = z.object({
  team: z.string(),
  isSample: z.boolean(),
  matches: z.array(MatchSchema),
  table: z.array(TableRowSchema).min(2),
  reactions: z.array(ReactionSchema),
});
export type Streak = z.infer<typeof StreakSchema>;

export const ReelSchema = z.object({
  _id: z.string(),
  title: z.string(),
  videoUrl: z.string(),
  posterUrl: z.string(),
  isSample: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type Reel = z.infer<typeof ReelSchema>;
export const ReelListSchema = z.array(ReelSchema);

export const ApiErrorSchema = z.object({ error: z.string(), details: z.unknown().optional() });

// ---------- Logic thuần (có unit test) ----------

/** Số trận thua liên tiếp tính từ trận gần nhất trở về trước. */
export function currentLosingStreak(matches: readonly Match[]): number {
  const sorted = [...matches].sort((a, b) => b.round - a.round);
  let streak = 0;
  for (const m of sorted) {
    if (m.goalsFor < m.goalsAgainst) streak += 1;
    else break;
  }
  return streak;
}

/** Xếp hạng: điểm, rồi hiệu số, rồi tên. */
export function rankTable(rows: readonly TableRow[]): TableRow[] {
  return [...rows].sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff || a.team.localeCompare(b.team));
}

/**
 * Khoảng cách điểm giữa một đội và vị trí áp chót (thứ 2 từ dưới lên).
 * Dương = đang ở trên áp chót bấy nhiêu điểm; âm = kém áp chót.
 */
export function deltaToSecondFromBottom(rows: readonly TableRow[], team: string): { position: number; secondFromBottom: TableRow; delta: number } {
  const ranked = rankTable(rows);
  const idx = ranked.findIndex((r) => r.team === team);
  if (idx === -1) throw new Error(`Không có đội ${team} trong bảng`);
  const second = ranked[ranked.length - 2];
  const me = ranked[idx];
  if (!second || !me) throw new Error('Bảng cần ít nhất 2 đội');
  return { position: idx + 1, secondFromBottom: second, delta: me.points - second.points };
}
