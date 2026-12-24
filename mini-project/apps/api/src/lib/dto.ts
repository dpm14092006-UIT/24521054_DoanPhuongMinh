import { type Post, PostSchema, ReelSchema, type Reel } from '@s3t/contracts';
import type { Types } from 'mongoose';

interface PostDoc { _id: Types.ObjectId; authorUid: string; username: string; caption: string; mediaUrl: string; track: string; clientRequestId: string; createdAt: Date }
interface ReelDoc { _id: Types.ObjectId; title: string; videoUrl: string; posterUrl: string; isSample: boolean; createdAt: Date }

// Kiểm tra bằng Zod cả dữ liệu đi RA, để DB hỏng cũng không làm vỡ hợp đồng với frontend.
export const toPost = (d: PostDoc): Post => PostSchema.parse({ ...d, _id: d._id.toString(), createdAt: d.createdAt.toISOString() });
export const toReel = (d: ReelDoc): Reel => ReelSchema.parse({ ...d, _id: d._id.toString(), createdAt: d.createdAt.toISOString() });
