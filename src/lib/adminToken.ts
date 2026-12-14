import crypto from 'crypto';
import type { DecodedIdToken } from 'firebase-admin/auth';

export type HandleRole = 'farmer' | 'buyer' | 'admin';

export interface SampleRoleConfig {
  handle: string;
  aliases: string[];
  uid: string;
  name: string;
  role: HandleRole;
  location: string;
  district: string;
  taluk: string;
  companyName?: string;
}

export const SAMPLE_ROLE_ACCOUNTS: Record<HandleRole, SampleRoleConfig> = {
  farmer: {
    handle: 'ramesh.gowda@harvestiq.demo',
    aliases: ['farmer', 'farmer@harvestiq.demo', 'ramesh.gowda@harvestiq.demo'],
    uid: 'demo-farmer-ramesh',
    name: 'Ramesh Gowda',
    role: 'farmer',
    location: 'Nanjangud Taluk',
    district: 'Mysuru',
    taluk: 'Nanjangud',
  },
  buyer: {
    handle: 'procurement@kaveriagro.demo',
    aliases: ['buyer', 'buyer@harvestiq.demo', 'procurement@kaveriagro.demo'],
    uid: 'demo-buyer-kaveri',
    name: 'Anand Deshmukh',
    role: 'buyer',
    location: 'Yeshwanthpur APMC Yard',
    district: 'Bengaluru Urban',
    taluk: 'Bengaluru North',
    companyName: 'Kaveri Agro Exports',
  },
  admin: {
    handle: 'admin@harvestiq.demo',
    aliases: ['admin', 'admin@harvestiq.demo'],
    uid: 'demo-admin-iq',
    name: 'Priya Nair',
    role: 'admin',
    location: 'AgriTech Operations Center',
    district: 'Bengaluru Urban',
    taluk: 'Bengaluru South',
  },
};

export const SAMPLE_ADMIN_HANDLE = SAMPLE_ROLE_ACCOUNTS.admin.handle;
export const SAMPLE_ADMIN_UID = SAMPLE_ROLE_ACCOUNTS.admin.uid;
export const SAMPLE_ADMIN_NAME = SAMPLE_ROLE_ACCOUNTS.admin.name;

const SESSION_SECRET = process.env['ADMIN_SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');
const SESSION_PREFIX = 'hiq_session.';
const LEGACY_ADMIN_PREFIX = 'hiq_admin.';

interface SessionTokenPayload {
  uid: string;
  email: string;
  name: string;
  role: HandleRole;
  iat: number;
  exp: number;
}

export function resolveSampleAccountByHandle(
  rawHandle: string,
  expectedRole?: HandleRole,
): SampleRoleConfig | null {
  const normalized = rawHandle.trim().toLowerCase();
  if (!normalized) return null;
  const rolesToCheck: HandleRole[] = expectedRole ? [expectedRole] : ['farmer', 'buyer', 'admin'];
  for (const r of rolesToCheck) {
    if (SAMPLE_ROLE_ACCOUNTS[r].aliases.includes(normalized)) {
      return SAMPLE_ROLE_ACCOUNTS[r];
    }
  }
  return null;
}

export function hashAdminPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyAdminPassword(password: string, storedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function verifyConstantTimeSecret(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(payload: {
  uid: string;
  email: string;
  name: string;
  role: HandleRole;
}): string {
  const now = Date.now();
  const fullPayload: SessionTokenPayload = {
    uid: payload.uid,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    iat: now,
    exp: now + 8 * 60 * 60 * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encodedPayload).digest('base64url');
  return `${SESSION_PREFIX}${encodedPayload}.${sig}`;
}

export function signAdminSessionToken(payload: { uid: string; email: string; name: string }): string {
  return signSessionToken({ ...payload, role: 'admin' });
}

export function verifySessionToken(token: string): DecodedIdToken | null {
  let body = '';
  if (token.startsWith(SESSION_PREFIX)) {
    body = token.slice(SESSION_PREFIX.length);
  } else if (token.startsWith(LEGACY_ADMIN_PREFIX)) {
    body = token.slice(LEGACY_ADMIN_PREFIX.length);
  } else {
    return null;
  }

  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0) return null;

  const encodedPayload = body.slice(0, dotIdx);
  const providedSig = body.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (
      !parsed ||
      (parsed.role !== 'farmer' && parsed.role !== 'buyer' && parsed.role !== 'admin') ||
      !parsed.uid ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: parsed.email,
      name: parsed.name,
      role: parsed.role,
      aud: 'harvest-iq-session',
      auth_time: Math.floor(parsed.iat / 1000),
      exp: Math.floor(parsed.exp / 1000),
      firebase: { identities: {}, sign_in_provider: 'custom' },
      iat: Math.floor(parsed.iat / 1000),
      iss: parsed.role === 'admin' ? 'harvest-iq-admin' : 'harvest-iq-session',
      sub: parsed.uid,
    } as DecodedIdToken;
  } catch {
    return null;
  }
}

export function verifyAdminSessionToken(token: string): DecodedIdToken | null {
  return verifySessionToken(token);
}
