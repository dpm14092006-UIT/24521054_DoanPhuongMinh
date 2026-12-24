import multer from 'multer';

export const MAX_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;

export class BadRequest extends Error {
  status = 400;
}

// Đọc vài byte đầu của file để biết nó THẬT SỰ là gì, không tin phần đuôi hay mimetype client gửi.
export function sniffImage(buf: Buffer): (typeof ALLOWED_MIME)[number] | null {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'image/png';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if ((ALLOWED_MIME as readonly string[]).includes(file.mimetype)) cb(null, true);
    else cb(new BadRequest('Chỉ nhận JPEG, PNG, WebP'));
  },
}).single('avatar');
