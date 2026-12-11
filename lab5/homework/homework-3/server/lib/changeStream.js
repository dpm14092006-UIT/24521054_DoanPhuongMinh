import { Message } from '../models/Message.js';
import { pusher } from './pusher.js';

let resumeToken = null; // vị trí cuối cùng đã xử lý, để nối lại đúng chỗ khi bị ngắt
let retryDelay = 1000;

// Theo dõi tin nhắn MỚI trong MongoDB và phát tới đúng phòng qua Pusher
export function startMessageStream() {
  const options = resumeToken ? { resumeAfter: resumeToken } : {};
  const stream = Message.watch([{ $match: { operationType: 'insert' } }], options);

  stream.on('change', async (change) => {
    resumeToken = change._id;
    retryDelay = 1000; // chạy ổn lại thì reset thời gian chờ
    const doc = change.fullDocument;
    try {
      await pusher.trigger(`room-${doc.roomId}`, 'new-message', {
        _id: doc._id.toString(), // _id ổn định => React key ổn định
        roomId: doc.roomId,
        text: doc.text,
        senderUid: doc.senderUid,
        senderName: doc.senderName,
        role: doc.role,
        createdAt: doc.createdAt,
      });
    } catch (err) {
      console.error('Pusher trigger lỗi:', err.message);
    }
  });

  // Mất kết nối / lỗi: đóng stream cũ rồi mở lại sau 1s, 2s, 4s... (tối đa 30s)
  stream.on('error', (err) => {
    console.error('Change stream lỗi, sẽ kết nối lại:', err.message);
    stream.close().catch(() => {});
    setTimeout(startMessageStream, retryDelay);
    retryDelay = Math.min(retryDelay * 2, 30_000);
  });

  return stream;
}
