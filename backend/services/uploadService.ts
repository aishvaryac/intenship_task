import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import type { AttachmentRecord } from '../../shared/schemas.ts';
import { env, hasCloudinaryConfig } from '../config/env.ts';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB limit

const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf']);
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

interface LocalStoredUpload {
  id: string;
  filename: string;
  mimeType: string;
  buffer: Buffer;
  ownerId: string;
}

const localUploadStore = new Map<string, LocalStoredUpload>();

if (hasCloudinaryConfig()) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
}

export function verifyMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Only PNG, JPG, WEBP, and PDF files up to 5 MB are allowed'));
      return;
    }
    cb(null, true);
  },
});

export async function storeTaskAttachment(
  file: Express.Multer.File,
  ownerId: string
): Promise<AttachmentRecord> {
  if (!verifyMagicBytes(file.buffer, file.mimetype)) {
    throw new Error('File content does not match declared file extension');
  }

  const safeFilename = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');

  if (hasCloudinaryConfig()) {
    const resourceType = file.mimetype === 'application/pdf' ? 'raw' : 'image';
    const result = await new Promise<{ secure_url: string; public_id: string }>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: 'pulseworks-ai',
            resource_type: resourceType,
            use_filename: true,
            unique_filename: true,
          },
          (err, res) => {
            if (err || !res) {
              reject(err || new Error('Cloudinary upload failed'));
              return;
            }
            resolve({ secure_url: res.secure_url, public_id: res.public_id });
          }
        );
        stream.end(file.buffer);
      }
    );

    return {
      id: result.public_id,
      filename: safeFilename,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      url: result.secure_url,
      storage: 'cloudinary',
      uploadedAt: new Date().toISOString(),
    };
  }

  const id = crypto.randomUUID();
  localUploadStore.set(id, {
    id,
    filename: safeFilename,
    mimeType: file.mimetype,
    buffer: file.buffer,
    ownerId,
  });

  if (localUploadStore.size > 100) {
    const oldestKey = localUploadStore.keys().next().value;
    if (oldestKey) localUploadStore.delete(oldestKey);
  }

  return {
    id,
    filename: safeFilename,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    url: `/api/uploads/${id}`,
    storage: 'local',
    uploadedAt: new Date().toISOString(),
  };
}

export function getLocalUpload(id: string): LocalStoredUpload | undefined {
  return localUploadStore.get(id);
}
