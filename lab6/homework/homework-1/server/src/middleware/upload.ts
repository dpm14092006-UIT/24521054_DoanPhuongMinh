import type { RequestHandler } from 'express';
import multer from 'multer';
import { ALLOWED_MIME, MAX_UPLOAD_BYTES } from '../schemas/media.js';
import { matchesDeclaredType } from '../lib/magicBytes.js';
import { HttpError } from './errors.js';

// Multer 2.x (>= 2.3.0, patched for GHSA-qvfw-j98x-7q72) in memory only: no GridFS, nothing on disk.
// fileFilter is synchronous and rejects disallowed MIME types before the body is buffered;
// limits stop oversize files and extra parts.
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 5, parts: 6 },
  fileFilter: (_req, file, cb) => {
    if ((ALLOWED_MIME as readonly string[]).includes(file.mimetype)) cb(null, true);
    else cb(new HttpError(400, 'Only image/jpeg, image/png or image/webp'));
  },
}).single('file');

// After buffering: the bytes must really be the declared image type (magic-byte check).
export const verifyMagicBytes: RequestHandler = (req, _res, next) => {
  const file = req.file;
  if (!file) throw new HttpError(400, 'File field "file" is required');
  if (!matchesDeclaredType(file.buffer, file.mimetype)) {
    throw new HttpError(400, 'File content does not match its declared image type');
  }
  next();
};
