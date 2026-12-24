import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// Kiểm tra "magic bytes": vài byte đầu cho biết file thật sự là loại gì
export function isRealImage(buf: Buffer) {
  const jpg = buf[0] === 0xff && buf[1] === 0xd8;
  const png = buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const webp = buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP';
  return jpg || png || webp;
}

export const avatarRouter = Router();
avatarRouter.post('/avatar', upload.single('file'), (req, res) => {
  if (!req.file || !isRealImage(req.file.buffer)) {
    return res.status(400).json({ error: 'Không phải ảnh hợp lệ' });
  }
  res.json({ ok: true });
});

// Lỗi của multer (ví dụ quá 5MB) là lỗi của client: trả 413/400 thay vì 500.
avatarRouter.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (!(err instanceof multer.MulterError)) return next(err);
  res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.code });
});
