import crypto from 'node:crypto';

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import config, { requireR2PrivateConfig, requireR2PublicConfig } from '../config';
import AppError from '../errors/AppError';
import { logger } from './logger';

export type StorageVisibility = 'public' | 'private';

export interface UploadedR2Object {
  key: string;
  url: string | null;
  bucket: string;
  visibility: StorageVisibility;
  contentType: string;
  size: number;
}

const MIME_TO_EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif'
};

export const ALLOWED_IMAGE_MIME_TYPES = new Set(Object.keys(MIME_TO_EXTENSION));
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

let cachedR2Client: S3Client | null = null;
let cachedEndpointKey: string | null = null;

export const isR2PublicConfigured = (): boolean => {
  const { accessKeyId, secretAccessKey, endpoint, publicBucketName, publicUrl } = config.r2;
  return Boolean(accessKeyId && secretAccessKey && endpoint && publicBucketName && publicUrl);
};

export const isR2PrivateConfigured = (): boolean => {
  const { accessKeyId, secretAccessKey, endpoint, privateBucketName } = config.r2;
  return Boolean(accessKeyId && secretAccessKey && endpoint && privateBucketName);
};

const getR2Client = (endpoint: string, accessKeyId: string, secretAccessKey: string): S3Client => {
  const cacheKey = `${endpoint}:${accessKeyId}`;
  if (!cachedR2Client || cachedEndpointKey !== cacheKey) {
    cachedR2Client = new S3Client({
      region: 'auto',
      endpoint,
      credentials: {
        accessKeyId,
        secretAccessKey
      }
    });
    cachedEndpointKey = cacheKey;
  }
  return cachedR2Client;
};

/**
 * Inspects file magic bytes to prevent spoofed Content-Type headers.
 */
export const detectImageMimeFromBuffer = (buffer: Buffer): string | null => {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  // AVIF: ....ftypavif / ....ftypavis
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis' || brand === 'mif1') {
      return 'image/avif';
    }
  }

  return null;
};

const sanitizeFolder = (folder: string): string =>
  folder
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9/_-]/g, '');

export const extractPublicR2KeyFromUrl = (
  url: string | null | undefined,
  publicBaseUrl: string | undefined = config.r2.publicUrl
): string | null => {
  if (!url || !publicBaseUrl) {
    return null;
  }

  const normalizedBase = publicBaseUrl.replace(/\/+$/, '');
  if (!url.startsWith(`${normalizedBase}/`)) {
    return null;
  }

  const rawKey = url.slice(normalizedBase.length + 1).split('?')[0];
  if (!rawKey || rawKey.includes('..')) {
    return null;
  }

  try {
    return decodeURIComponent(rawKey);
  } catch {
    return rawKey;
  }
};

export const uploadPublicImageToR2 = async (params: {
  buffer: Buffer;
  declaredMimeType?: string;
  folder: string;
  ownerId: string;
}): Promise<UploadedR2Object> => {
  let r2Cfg: ReturnType<typeof requireR2PublicConfig>;
  try {
    r2Cfg = requireR2PublicConfig();
  } catch {
    throw new AppError(
      503,
      'Cloudflare R2 public storage is not configured. Check R2_* settings in backend/.env.'
    );
  }

  if (params.buffer.length === 0) {
    throw new AppError(400, 'Uploaded file is empty.');
  }

  if (params.buffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new AppError(400, 'Image size must be 5 MB or smaller.');
  }

  const detectedMime = detectImageMimeFromBuffer(params.buffer);
  if (!detectedMime || !ALLOWED_IMAGE_MIME_TYPES.has(detectedMime)) {
    throw new AppError(400, 'Unsupported image format. Please upload a JPEG, PNG, WebP, or AVIF.');
  }

  const ext = MIME_TO_EXTENSION[detectedMime];
  const safeFolder = sanitizeFolder(params.folder) || 'uploads';
  const safeOwner = sanitizeFolder(params.ownerId);
  const key = `${safeFolder}/${safeOwner}/${crypto.randomUUID()}.${ext}`;

  const client = getR2Client(r2Cfg.R2_ENDPOINT, r2Cfg.R2_ACCESS_KEY_ID, r2Cfg.R2_SECRET_ACCESS_KEY);

  await client.send(
    new PutObjectCommand({
      Bucket: r2Cfg.R2_PUBLIC_BUCKET_NAME,
      Key: key,
      Body: params.buffer,
      ContentType: detectedMime,
      CacheControl: 'public, max-age=31536000, immutable'
    })
  );

  const publicBase = r2Cfg.R2_PUBLIC_URL.replace(/\/+$/, '');
  return {
    key,
    url: `${publicBase}/${key}`,
    bucket: r2Cfg.R2_PUBLIC_BUCKET_NAME,
    visibility: 'public',
    contentType: detectedMime,
    size: params.buffer.length
  };
};

export const uploadSeedImageToR2 = async (params: {
  key: string;
  buffer: Buffer;
}): Promise<UploadedR2Object> => {
  const r2Cfg = requireR2PublicConfig();
  const detectedMime = detectImageMimeFromBuffer(params.buffer);
  if (!detectedMime || !ALLOWED_IMAGE_MIME_TYPES.has(detectedMime)) {
    throw new AppError(400, `Unsupported seed image format for ${params.key}`);
  }

  const cleanKey = params.key.replace(/^\/+/, '');
  const client = getR2Client(r2Cfg.R2_ENDPOINT, r2Cfg.R2_ACCESS_KEY_ID, r2Cfg.R2_SECRET_ACCESS_KEY);

  await client.send(
    new PutObjectCommand({
      Bucket: r2Cfg.R2_PUBLIC_BUCKET_NAME,
      Key: cleanKey,
      Body: params.buffer,
      ContentType: detectedMime,
      CacheControl: 'public, max-age=31536000, immutable'
    })
  );

  const publicBase = r2Cfg.R2_PUBLIC_URL.replace(/\/+$/, '');
  return {
    key: cleanKey,
    url: `${publicBase}/${cleanKey}`,
    bucket: r2Cfg.R2_PUBLIC_BUCKET_NAME,
    visibility: 'public',
    contentType: detectedMime,
    size: params.buffer.length
  };
};

export const uploadPrivateObjectToR2 = async (params: {
  buffer: Buffer;
  contentType: string;
  folder: string;
  ownerId: string;
  extension: string;
}): Promise<UploadedR2Object> => {
  let r2Cfg: ReturnType<typeof requireR2PrivateConfig>;
  try {
    r2Cfg = requireR2PrivateConfig();
  } catch {
    throw new AppError(
      503,
      'Cloudflare R2 private storage is not configured. Check R2_PRIVATE_BUCKET_NAME in backend/.env.'
    );
  }

  const safeFolder = sanitizeFolder(params.folder) || 'private';
  const safeOwner = sanitizeFolder(params.ownerId);
  const safeExt = params.extension.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'bin';
  const key = `${safeFolder}/${safeOwner}/${crypto.randomUUID()}.${safeExt}`;

  const client = getR2Client(r2Cfg.R2_ENDPOINT, r2Cfg.R2_ACCESS_KEY_ID, r2Cfg.R2_SECRET_ACCESS_KEY);

  await client.send(
    new PutObjectCommand({
      Bucket: r2Cfg.R2_PRIVATE_BUCKET_NAME,
      Key: key,
      Body: params.buffer,
      ContentType: params.contentType,
      CacheControl: 'private, no-store'
    })
  );

  return {
    key,
    url: null,
    bucket: r2Cfg.R2_PRIVATE_BUCKET_NAME,
    visibility: 'private',
    contentType: params.contentType,
    size: params.buffer.length
  };
};

export const getPrivateSignedReadUrl = async (
  key: string,
  expiresInSeconds = 900
): Promise<string> => {
  let r2Cfg: ReturnType<typeof requireR2PrivateConfig>;
  try {
    r2Cfg = requireR2PrivateConfig();
  } catch {
    throw new AppError(503, 'Cloudflare R2 private storage is not configured.');
  }

  const client = getR2Client(r2Cfg.R2_ENDPOINT, r2Cfg.R2_ACCESS_KEY_ID, r2Cfg.R2_SECRET_ACCESS_KEY);

  const command = new GetObjectCommand({
    Bucket: r2Cfg.R2_PRIVATE_BUCKET_NAME,
    Key: key
  });

  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
};

export const deleteObjectFromR2 = async (params: {
  key: string;
  visibility?: StorageVisibility;
}): Promise<void> => {
  const visibility = params.visibility ?? 'public';

  if (visibility === 'private') {
    const r2Cfg = requireR2PrivateConfig();
    const client = getR2Client(
      r2Cfg.R2_ENDPOINT,
      r2Cfg.R2_ACCESS_KEY_ID,
      r2Cfg.R2_SECRET_ACCESS_KEY
    );
    await client.send(
      new DeleteObjectCommand({
        Bucket: r2Cfg.R2_PRIVATE_BUCKET_NAME,
        Key: params.key
      })
    );
    return;
  }

  const r2Cfg = requireR2PublicConfig();
  const client = getR2Client(r2Cfg.R2_ENDPOINT, r2Cfg.R2_ACCESS_KEY_ID, r2Cfg.R2_SECRET_ACCESS_KEY);
  await client.send(
    new DeleteObjectCommand({
      Bucket: r2Cfg.R2_PUBLIC_BUCKET_NAME,
      Key: params.key
    })
  );
};

export const safeDeletePublicUrlFromR2 = async (
  url: string | null | undefined
): Promise<boolean> => {
  const key = extractPublicR2KeyFromUrl(url);
  if (!key) {
    return false;
  }

  try {
    await r2Storage.deleteObjectFromR2({ key, visibility: 'public' });
    return true;
  } catch (error: unknown) {
    logger.warn(
      `Non-fatal R2 cleanup failure for key "${key}": ${error instanceof Error ? error.message : 'unknown error'}`
    );
    return false;
  }
};

export const r2Storage = {
  uploadPublicImageToR2,
  uploadPrivateObjectToR2,
  uploadSeedImageToR2,
  getPrivateSignedReadUrl,
  deleteObjectFromR2,
  extractPublicR2KeyFromUrl,
  safeDeletePublicUrlFromR2
};
