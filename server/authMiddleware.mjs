import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ServiceHttpError } from './eveService.mjs';
import { logSecurityEvent } from './monitoring.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SECURE_TOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const APP_CHECK_JWKS_URL = 'https://firebaseappcheck.googleapis.com/v1/jwks';

const UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

let cachedFirebaseConfig = null;
function loadFirebaseConfig() {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  try {
    const configPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
    cachedFirebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch {
    cachedFirebaseConfig = {};
  }
  return cachedFirebaseConfig;
}

export function getFirebaseProjectInfo() {
  const cfg = loadFirebaseConfig();
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    cfg.projectId ||
    'possible-transformer-fcbh2';
  const projectNumber =
    process.env.FIREBASE_PROJECT_NUMBER?.trim() ||
    cfg.messagingSenderId ||
    '788779894272';
  return { projectId, projectNumber };
}

let certsCache = { certs: null, expiresAt: 0 };
let appCheckJwksCache = { keys: null, expiresAt: 0 };

function parseMaxAgeSeconds(cacheControlHeader, fallbackSeconds = 3600) {
  if (!cacheControlHeader || typeof cacheControlHeader !== 'string') {
    return fallbackSeconds;
  }
  const match = cacheControlHeader.match(/max-age=(\d+)/i);
  if (!match) return fallbackSeconds;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(86400, parsed) : fallbackSeconds;
}

async function fetchGooglePublicCerts(fetchFn = fetch) {
  const now = Date.now();
  if (certsCache.certs && now < certsCache.expiresAt) {
    return certsCache.certs;
  }
  try {
    const res = await fetchFn(SECURE_TOKEN_CERTS_URL, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      throw new Error(`Google certs endpoint returned ${res.status}`);
    }
    const certs = await res.json();
    if (!certs || typeof certs !== 'object') {
      throw new Error('Invalid certs payload');
    }
    const maxAgeSec = parseMaxAgeSeconds(res.headers?.get?.('cache-control'), 3600);
    certsCache = {
      certs,
      expiresAt: now + maxAgeSec * 1000,
    };
    return certs;
  } catch {
    if (certsCache.certs) {
      return certsCache.certs;
    }
    throw new ServiceHttpError(
      'Unable to verify authentication session right now.',
      503,
      'AUTH_VERIFIER_UNAVAILABLE',
      '2',
    );
  }
}

async function fetchAppCheckJwks(fetchFn = fetch) {
  const now = Date.now();
  if (appCheckJwksCache.keys && now < appCheckJwksCache.expiresAt) {
    return appCheckJwksCache.keys;
  }
  const res = await fetchFn(APP_CHECK_JWKS_URL, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`App Check JWKS returned ${res.status}`);
  }
  const body = await res.json();
  if (!body || !Array.isArray(body.keys)) {
    throw new Error('Invalid App Check JWKS payload');
  }
  const maxAgeSec = parseMaxAgeSeconds(res.headers?.get?.('cache-control'), 3600);
  appCheckJwksCache = {
    keys: body.keys,
    expiresAt: now + maxAgeSec * 1000,
  };
  return body.keys;
}

function decodeBase64UrlJson(segment, label) {
  try {
    const text = Buffer.from(segment, 'base64url').toString('utf8');
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`Invalid JWT ${label}`);
    }
    return parsed;
  } catch {
    throw new ServiceHttpError('Invalid authentication token.', 401, 'INVALID_AUTH_TOKEN');
  }
}

export function clearAuthCachesForTests() {
  certsCache = { certs: null, expiresAt: 0 };
  appCheckJwksCache = { keys: null, expiresAt: 0 };
}

export async function verifyFirebaseIdToken(token, options = {}) {
  if (!token || typeof token !== 'string') {
    throw new ServiceHttpError(
      'Authentication required. Sign in with Google to access E.V.E. live protocols.',
      401,
      'AUTH_REQUIRED',
    );
  }

  const trimmed = token.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts.some((p) => !p)) {
    throw new ServiceHttpError('Invalid authentication token.', 401, 'INVALID_AUTH_TOKEN');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson(headerB64, 'header');
  const payload = decodeBase64UrlJson(payloadB64, 'payload');

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new ServiceHttpError('Unsupported authentication token algorithm.', 401, 'INVALID_AUTH_TOKEN');
  }

  const { projectId } = getFirebaseProjectInfo();
  const nowSec = typeof options.nowSec === 'number' ? options.nowSec : Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.iss !== expectedIssuer) {
    throw new ServiceHttpError('Invalid authentication token issuer.', 401, 'INVALID_AUTH_TOKEN');
  }
  if (payload.aud !== projectId) {
    throw new ServiceHttpError('Invalid authentication token audience.', 401, 'INVALID_AUTH_TOKEN');
  }
  if (typeof payload.sub !== 'string' || !UID_REGEX.test(payload.sub)) {
    throw new ServiceHttpError('Invalid authentication subject.', 401, 'INVALID_AUTH_TOKEN');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new ServiceHttpError(
      'Your session token expired. Refreshing credentials and retrying.',
      401,
      'AUTH_EXPIRED',
    );
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new ServiceHttpError('Authentication token issued in the future.', 401, 'INVALID_AUTH_TOKEN');
  }
  if (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 300) {
    throw new ServiceHttpError('Authentication token time invalid.', 401, 'INVALID_AUTH_TOKEN');
  }

  const certs = options.certsOverride || (await fetchGooglePublicCerts(options.fetchFn));
  const pem = certs?.[header.kid];
  if (!pem || typeof pem !== 'string') {
    throw new ServiceHttpError('Unrecognized authentication signing key.', 401, 'INVALID_AUTH_TOKEN');
  }

  const signatureValid = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerB64}.${payloadB64}`, 'utf8'),
    pem,
    Buffer.from(signatureB64, 'base64url'),
  );
  if (!signatureValid) {
    throw new ServiceHttpError('Invalid authentication signature.', 401, 'INVALID_AUTH_TOKEN');
  }

  const allowUnverifiedEmail = process.env.ALLOW_UNVERIFIED_EMAIL_API === 'true';
  if (!allowUnverifiedEmail && payload.email_verified !== true) {
    throw new ServiceHttpError(
      'Verified email authentication is required for cloud E.V.E. endpoints.',
      403,
      'EMAIL_NOT_VERIFIED',
    );
  }

  return {
    uid: payload.sub,
    emailVerified: Boolean(payload.email_verified),
    signInProvider: payload.firebase?.sign_in_provider || 'unknown',
  };
}

export async function verifyAppCheckToken(token, options = {}) {
  if (!token || typeof token !== 'string') {
    return { present: false, verified: false, reason: 'MISSING' };
  }
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts.some((p) => !p)) {
    return { present: true, verified: false, reason: 'MALFORMED' };
  }
  try {
    const [headerB64, payloadB64, signatureB64] = parts;
    const header = decodeBase64UrlJson(headerB64, 'header');
    const payload = decodeBase64UrlJson(payloadB64, 'payload');
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') {
      return { present: true, verified: false, reason: 'BAD_ALG' };
    }
    const { projectNumber } = getFirebaseProjectInfo();
    const nowSec = typeof options.nowSec === 'number' ? options.nowSec : Math.floor(Date.now() / 1000);
    const expectedIss = `https://firebaseappcheck.googleapis.com/${projectNumber}`;
    const expectedAud = `projects/${projectNumber}`;

    const audList = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (payload.iss !== expectedIss || !audList.includes(expectedAud)) {
      return { present: true, verified: false, reason: 'CLAIM_MISMATCH' };
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
      return { present: true, verified: false, reason: 'EXPIRED' };
    }

    const keys = options.jwksOverride || (await fetchAppCheckJwks(options.fetchFn));
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) {
      return { present: true, verified: false, reason: 'UNKNOWN_KID' };
    }
    const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const sigOk = crypto.verify(
      'RSA-SHA256',
      Buffer.from(`${headerB64}.${payloadB64}`, 'utf8'),
      publicKey,
      Buffer.from(signatureB64, 'base64url'),
    );
    return {
      present: true,
      verified: Boolean(sigOk),
      reason: sigOk ? 'OK' : 'BAD_SIGNATURE',
    };
  } catch {
    return { present: true, verified: false, reason: 'VERIFICATION_ERROR' };
  }
}

export function extractBearerToken(req) {
  const raw = req?.headers?.authorization || req?.headers?.Authorization;
  if (typeof raw !== 'string') return '';
  const match = raw.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

export function extractHeader(req, name) {
  const lower = name.toLowerCase();
  const headers = req?.headers;
  if (!headers || typeof headers !== 'object') return '';
  if (typeof headers.get === 'function') {
    return headers.get(lower) || headers.get(name) || '';
  }
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      return Array.isArray(v) ? String(v[0] || '') : String(v || '');
    }
  }
  return '';
}

export async function authenticateApiRequest(req, options = {}) {
  const bearer = extractBearerToken(req);
  const authContext = await verifyFirebaseIdToken(bearer, options);

  const enforceAppCheck =
    typeof options.enforceAppCheck === 'boolean'
      ? options.enforceAppCheck
      : process.env.FIREBASE_APP_CHECK_ENFORCE === 'true';
  const appCheckToken = extractHeader(req, 'x-firebase-appcheck');
  let appCheckVerified = false;

  if (appCheckToken || enforceAppCheck) {
    const check = await verifyAppCheckToken(appCheckToken, options);
    appCheckVerified = check.verified;
    if (!check.verified) {
      if (enforceAppCheck) {
        throw new ServiceHttpError(
          'Firebase App Check verification is required.',
          403,
          check.present ? 'INVALID_APP_CHECK_TOKEN' : 'APP_CHECK_REQUIRED',
        );
      }
      logSecurityEvent('warn', 'app_check_unverified', {
        reason: check.reason,
      });
    }
  }

  return {
    ...authContext,
    appCheckVerified,
  };
}
