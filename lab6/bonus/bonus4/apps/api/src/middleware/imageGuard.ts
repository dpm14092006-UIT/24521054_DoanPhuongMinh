import multer from 'multer';
import { detectImageType } from '../security/fileSignature';

export const MAX_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;

export class BadRequest extends Error {
  status = 400;
}

// Đọc vài byte đầu của file để biết nó THẬT SỰ là gì, không tin phần đuôi hay mimetype client gửi.
export function sniffImage(buf: Buffer): (typeof ALLOWED_MIME)[number] | null {
  return detectImageType(buf)?.mime ?? null;
}

export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if ((ALLOWED_MIME as readonly string[]).includes(file.mimetype)) cb(null, true);
    else cb(new BadRequest('Chỉ nhận JPEG, PNG, WebP'));
  },
}).single('avatar');
