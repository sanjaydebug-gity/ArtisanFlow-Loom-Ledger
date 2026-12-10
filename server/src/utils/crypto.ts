import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getEnv } from '../config/env.js';

const BCRYPT_COST = 10; // fast & strong; production can set 12 via env if desired

export async function hashSecret(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export async function verifySecret(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function hmacSha256(value: string): string {
  const secret = getEnv().JWT_ACCESS_SECRET;
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function deriveAesKey(): Buffer {
  return crypto.createHash('sha256').update(getEnv().PII_ENCRYPTION_KEY).digest();
}

export function encryptField(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptField(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) return payload;
  const [ivHex, tagHex, encHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    deriveAesKey(),
    Buffer.from(ivHex, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskLast4(value: string, prefix = 'XXXX-XXXX-'): string {
  const clean = value.replace(/\s+/g, '');
  if (clean.length <= 4) return `${prefix}XXXX`;
  return `${prefix}${clean.slice(-4)}`;
}

export function maskAadhaarLikeId(id: string): string {
  return maskLast4(id.replace(/\D/g, ''), 'XXXX-XXXX-');
}

export function maskUpi(upi: string): string {
  const [user, handle] = upi.split('@');
  if (!user || !handle) return '***';
  const head = user.slice(0, Math.min(2, user.length));
  return `${head}***@${handle}`;
}

export function maskPhone(phone: string): string {
  const clean = phone.replace(/\D/g, '');
  if (clean.length < 4) return 'XXXXXX';
  return `${clean.slice(0, 2)}••••${clean.slice(-4)}`;
}

export function generateNumericOtp(digits = 6): string {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits;
  return String(crypto.randomInt(min, max));
}
