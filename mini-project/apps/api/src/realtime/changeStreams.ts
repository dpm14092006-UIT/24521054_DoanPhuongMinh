import type { ChangeStream } from 'mongodb';
import type { Broadcaster } from '../lib/realtime';
import { toPost } from '../lib/dto';
import { PetitionModel, PostModel, ReactionModel } from '../models';

/**
 * MongoDB Change Stream → Pusher (slide 42, card 2/3).
 * Chỉ phát đúng tài liệu vừa đổi, frontend chèn vào đầu danh sách (delta), không tải lại cả feed.
 * Cần MongoDB chạy replica set (Atlas có sẵn; khi test dùng MongoMemoryReplSet).
 */
export function startChangeStreams(pusher: Broadcaster): () => Promise<void> {
  const streams: ChangeStream[] = [];
  const safe = (p: Promise<unknown>) => p.catch((e: unknown) => console.error('[pusher] gửi thất bại', e));

  const posts = PostModel.watch([{ $match: { operationType: { $in: ['insert', 'update', 'delete'] } } }], { fullDocument: 'updateLookup' });
  posts.on('change', (ch) => {
    if (ch.operationType === 'insert') void safe(pusher.trigger('posts', 'inserted', toPost(ch.fullDocument)));
    else if (ch.operationType === 'update' && ch.fullDocument) void safe(pusher.trigger('posts', 'updated', toPost(ch.fullDocument)));
    else if (ch.operationType === 'delete') void safe(pusher.trigger('posts', 'deleted', { _id: ch.documentKey._id.toString() }));
  });
  streams.push(posts);

  const petitions = PetitionModel.watch([{ $match: { operationType: 'update' } }], { fullDocument: 'updateLookup' });
  petitions.on('change', (ch) => {
    if (ch.operationType === 'update' && ch.fullDocument) {
      void safe(pusher.trigger('petitions', 'updated', { _id: ch.fullDocument._id, count: ch.fullDocument.count }));
    }
  });
  streams.push(petitions);

  const reactions = ReactionModel.watch([{ $match: { operationType: 'insert' } }]);
  reactions.on('change', (ch) => {
    if (ch.operationType === 'insert') {
      const r = ch.fullDocument;
      void safe(pusher.trigger('mandan', 'reaction', { _id: r._id.toString(), author: r.author, text: r.text, createdAt: r.createdAt.toISOString() }));
    }
  });
  streams.push(reactions);

  for (const s of streams) s.on('error', (e) => console.error('[change-stream] lỗi', e));
  return async () => {
    await Promise.all(streams.map((s) => s.close()));
  };
}
