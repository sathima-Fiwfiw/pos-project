import { BadRequestException, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function getUploadsRootDir(): string {
  return resolve(process.cwd(), 'uploads');
}

export function getProductUploadsDir(): string {
  const dir = join(getUploadsRootDir(), 'products');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

@Injectable()
export class UploadsService {
  saveProductImageFromDataUrl(dataUrl: string, originalName?: string): string {
    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(
      dataUrl.trim(),
    );
    if (!match) {
      throw new BadRequestException(
        'รองรับเฉพาะไฟล์รูปภาพ PNG, JPG หรือ WebP เท่านั้น',
      );
    }

    const mime = match[1].toLowerCase();
    const base64Body = match[2];
    const buffer = Buffer.from(base64Body, 'base64');

    if (buffer.byteLength === 0) {
      throw new BadRequestException('ไฟล์รูปภาพว่างเปล่า');
    }
    if (buffer.byteLength > MAX_IMAGE_BYTES) {
      throw new BadRequestException('ขนาดรูปภาพต้องไม่เกิน 5 MB');
    }

    const ext = MIME_TO_EXT[mime] ?? (extname(originalName ?? '') || '.jpg');
    const safePrefix = (originalName ?? 'product')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 24) || 'product';
    const fileName = `${safePrefix}-${Date.now()}-${randomBytes(4).toString('hex')}${ext}`;

    const targetDir = getProductUploadsDir();
    const filePath = join(targetDir, fileName);
    writeFileSync(filePath, buffer);

    return `/uploads/products/${fileName}`;
  }

  deleteLocalProductImage(imageUrl?: string | null): void {
    if (!imageUrl || !imageUrl.startsWith('/uploads/products/')) return;
    const fileName = basename(imageUrl);
    if (!fileName || fileName.includes('..')) return;

    const targetDir = getProductUploadsDir();
    const fullPath = resolve(targetDir, fileName);
    if (!fullPath.startsWith(targetDir)) return;

    try {
      if (existsSync(fullPath)) {
        unlinkSync(fullPath);
      }
    } catch {
      // ignore cleanup failures
    }
  }
}
