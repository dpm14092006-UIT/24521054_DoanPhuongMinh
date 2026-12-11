import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import reelsRouter from './routes/reels.js';
import agentRouter from './routes/agent.js';
import messagesRouter from './routes/messages.js';
import { startMessageStream } from './lib/changeStream.js';
import { AppealSignature } from './models/AppealSignature.js';

const { MONGODB_URI, PORT = 5000, CLIENT_ORIGIN = 'http://localhost:5173' } = process.env;
// Cho phép nhiều địa chỉ frontend, cách nhau dấu phẩy (localhost + link deploy)
const allowedOrigins = CLIENT_ORIGIN.split(',').map((origin) => origin.trim());

if (!MONGODB_URI) {
  console.error('Thiếu MONGODB_URI trong file server/.env');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1); // tin đúng 1 proxy phía trước (Render, Railway...) để req.ip đúng
app.use(cors({ origin: allowedOrigins, exposedHeaders: ['RateLimit', 'RateLimit-Policy'] }));
app.use(express.json({ limit: '10kb' })); // chặn body quá lớn

// HW2: giới hạn 100 request/phút mỗi IP cho mọi API (theo llms.txt)
app.use('/api', rateLimit({ windowMs: 60_000, limit: 100, standardHeaders: 'draft-8', legacyHeaders: false }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use(reelsRouter);
app.use(agentRouter);
app.use(messagesRouter);

// Error handler cuối cùng (4 tham số): Express 5 tự đưa lỗi của hàm async xuống đây
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Mongoose 8: không callback, không useNewUrlParser / useUnifiedTopology
await mongoose.connect(MONGODB_URI);
await AppealSignature.init(); // chờ unique index tạo xong rồi mới nhận request
console.log('Đã kết nối MongoDB');
startMessageStream(); // HW3: MongoDB -> Pusher realtime

app.listen(PORT, () => console.log(`API chạy tại http://localhost:${PORT}`));
