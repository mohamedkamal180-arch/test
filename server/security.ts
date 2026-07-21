import * as crypto from 'crypto';

// Get secret keys from environment variables or use secure defaults
const JWT_SECRET = process.env.JWT_SECRET || 'gov_parking_jwt_secure_secret_2026_qatar_work';
const PERMIT_SECRET = process.env.PERMIT_SECRET || 'gov_parking_permit_hmac_secure_secret_2026_mol';

// Helper to convert Buffer to Base64URL
export function toBase64Url(buf: Buffer): string {
  return buf.toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

// Helper to convert String to Base64URL
export function stringToBase64Url(str: string): string {
  return toBase64Url(Buffer.from(str, 'utf-8'));
}

// Helper to parse Base64URL back to String
export function fromBase64Url(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf-8');
}

// Constant-time comparison helper to prevent timing attacks
export function safeCompare(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Lightweight secure JWT generation using Node's standard crypto
export function generateToken(payload: any, expiryHours = 24): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + expiryHours * 3600
  };

  const part1 = stringToBase64Url(JSON.stringify(header));
  const part2 = stringToBase64Url(JSON.stringify(fullPayload));

  const hmac = crypto.createHmac('sha256', JWT_SECRET);
  hmac.update(`${part1}.${part2}`);
  const signature = toBase64Url(hmac.digest());

  return `${part1}.${part2}.${signature}`;
}

// Verify JWT token and return payload, or null if invalid/expired
export function verifyToken(token: string): any | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [part1, part2, signature] = parts;
  try {
    const hmac = crypto.createHmac('sha256', JWT_SECRET);
    hmac.update(`${part1}.${part2}`);
    const expectedSignature = toBase64Url(hmac.digest());

    if (!safeCompare(signature, expectedSignature)) {
      return null;
    }

    const payload = JSON.parse(fromBase64Url(part2));
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && now > payload.exp) {
      return null; // Expired
    }

    return payload;
  } catch (e) {
    return null;
  }
}

// Sign QR code permit
// Format: v2.{base64url(payload)}.{base64url(hmac_sha256)}
export function signPermitQR(payload: { id: string; plate: string; spot: string; from: number; to: number; v: number }): string {
  const serialized = JSON.stringify(payload);
  const part1 = stringToBase64Url(serialized);

  const hmac = crypto.createHmac('sha256', PERMIT_SECRET);
  hmac.update(part1);
  const signature = toBase64Url(hmac.digest());

  return `v2.${part1}.${signature}`;
}

// Verify QR code permit
// Returns verified payload or throws error
export function verifyPermitQR(qrToken: string): { id: string; plate: string; spot: string; from: number; to: number; v: number } {
  if (!qrToken || !qrToken.startsWith('v2.')) {
    throw new Error('صيغة التصريح غير صالحة - يجب أن يبدأ بـ v2.');
  }

  const parts = qrToken.split('.');
  if (parts.length !== 3) {
    throw new Error('صيغة رمز التصريح مشوهة');
  }

  const [, part1, signature] = parts;

  // Validate signature
  const hmac = crypto.createHmac('sha256', PERMIT_SECRET);
  hmac.update(part1);
  const expectedSignature = toBase64Url(hmac.digest());

  if (!safeCompare(signature, expectedSignature)) {
    throw new Error('فشل التحقق من التوقيع الرقمي للتصريح (التصريح قد يكون مزوراً)');
  }

  try {
    const payload = JSON.parse(fromBase64Url(part1));
    if (!payload.id || !payload.plate || !payload.spot || !payload.from || !payload.to) {
      throw new Error('بيانات التصريح الرقمي ناقصة');
    }
    return payload;
  } catch (e) {
    throw new Error('فشل قراءة محتوى التصريح الرقمي');
  }
}
