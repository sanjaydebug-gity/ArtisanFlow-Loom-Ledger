import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { getEnv } from '../config/env.js';

export interface StorageService {
  saveFile(filename: string, buffer: Buffer): Promise<{ url: string; path: string }>;
}

export class LocalStorageService implements StorageService {
  async saveFile(filename: string, buffer: Buffer) {
    const dir = path.resolve(getEnv().UPLOAD_DIR);
    await fs.mkdir(dir, { recursive: true });
    const safeName = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const fullPath = path.join(dir, safeName);
    await fs.writeFile(fullPath, buffer);
    return { url: `/uploads/${safeName}`, path: fullPath };
  }
}

export const storageService: StorageService = new LocalStorageService();

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});
