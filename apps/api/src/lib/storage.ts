import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { config } from '../config';
import type { Readable } from 'node:stream';

/**
 * Private file storage. Uses an S3-compatible bucket when S3_BUCKET is set,
 * otherwise a local folder (development). Files are never public: they are
 * streamed through the API after a permission check.
 */
const s3 = config.storage.bucket
  ? new S3Client({
      region: config.storage.region,
      endpoint: config.storage.endpoint,
      forcePathStyle: !!config.storage.endpoint,
      credentials: config.storage.accessKeyId
        ? { accessKeyId: config.storage.accessKeyId, secretAccessKey: config.storage.secretAccessKey }
        : undefined,
    })
  : null;

export function newKey(prefix: string, ext: string) {
  return `${prefix}/${crypto.randomUUID()}${ext}`;
}

function localPath(key: string) {
  const base = path.resolve(config.storage.localDir);
  const p = path.resolve(base, key);
  if (!p.startsWith(base + path.sep)) throw new Error('Bad key');
  return p;
}

export async function putFile(key: string, body: Buffer, contentType: string) {
  if (s3) {
    await s3.send(new PutObjectCommand({ Bucket: config.storage.bucket, Key: key, Body: body, ContentType: contentType, ACL: 'private' as any }));
    return;
  }
  const p = localPath(key);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, body);
}

export async function getFile(key: string): Promise<{ body: Buffer }> {
  if (s3) {
    const r = await s3.send(new GetObjectCommand({ Bucket: config.storage.bucket, Key: key }));
    const chunks: Buffer[] = [];
    for await (const c of r.Body as Readable) chunks.push(Buffer.from(c));
    return { body: Buffer.concat(chunks) };
  }
  return { body: await fs.readFile(localPath(key)) };
}

export async function deleteFile(key: string) {
  try {
    if (s3) await s3.send(new DeleteObjectCommand({ Bucket: config.storage.bucket, Key: key }));
    else await fs.unlink(localPath(key));
  } catch {
    /* already gone */
  }
}

export const MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

/** Intro videos: MP4 (any ftyp brand) or WebM (EBML header). */
export function sniffVideo(buf: Buffer): '.mp4' | '.webm' | null {
  if (buf.length > 12 && buf.subarray(4, 8).toString() === 'ftyp') return '.mp4';
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return '.webm';
  return null;
}

/** Sends a stored video with HTTP range support, so the player can seek. */
export function sendVideo(req: { headers: Record<string, any> }, res: any, body: Buffer, ext: string) {
  const size = body.length;
  res.setHeader('content-type', MIME[ext] ?? 'application/octet-stream');
  res.setHeader('accept-ranges', 'bytes');
  res.setHeader('cache-control', 'private, max-age=300');
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
  if (!m || (!m[1] && !m[2])) { res.setHeader('content-length', size); return res.send(body); }
  let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  let end = m[1] && m[2] ? Number(m[2]) : size - 1;
  if (start >= size || start > end) { res.status(416).setHeader('content-range', `bytes */${size}`); return res.end(); }
  end = Math.min(end, size - 1);
  res.status(206);
  res.setHeader('content-range', `bytes ${start}-${end}/${size}`);
  res.setHeader('content-length', end - start + 1);
  return res.send(body.subarray(start, end + 1));
}

/** Checks magic bytes so a renamed file cannot pass as a PDF, DOCX or image. */
export function sniff(buf: Buffer): '.pdf' | '.docx' | '.png' | '.jpg' | '.webp' | null {
  if (buf.subarray(0, 5).toString() === '%PDF-') return '.pdf';
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return '.docx';
  if (buf[0] === 0x89 && buf.subarray(1, 4).toString() === 'PNG') return '.png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return '.webp';
  return null;
}
