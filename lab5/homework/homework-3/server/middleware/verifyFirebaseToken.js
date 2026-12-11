import { adminAuth } from '../lib/firebaseAdmin.js';

// Chặn mọi request ghi không có ID token hợp lệ (HTTP 401), trước khi chạm tới MongoDB
export async function verifyFirebaseToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing token' });
  }
  const token = authHeader.slice('Bearer '.length).trim();

  try {
    // Kiểm tra chữ ký, hạn dùng, project của token
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }
}
