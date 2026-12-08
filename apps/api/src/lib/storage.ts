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
};

/** Checks magic bytes so a renamed file cannot pass as a PDF, DOCX or image. */
export function sniff(buf: Buffer): '.pdf' | '.docx' | '.png' | '.jpg' | '.webp' | null {
  if (buf.subarray(0, 5).toString() === '%PDF-') return '.pdf';
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return '.docx';
  if (buf[0] === 0x89 && buf.subarray(1, 4).toString() === 'PNG') return '.png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return '.webp';
  return null;
}
