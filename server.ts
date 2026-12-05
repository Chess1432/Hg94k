import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  DEFAULT_TLD_CATALOG,
  calculateOrderQuote,
  isValidDomainLabel,
  normalizeDomainQuery,
  sanitizeText
} from './src/domain/domainLogic.ts';
import { registrarAdapter } from './src/services/registrarAdapter.ts';

dotenv.config();

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseConfig: FirebaseAppletConfig | null = null;
if (fs.existsSync(configPath)) {
  try {
    firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
  } catch {
    firebaseConfig = null;
  }
}

const adminApp =
  firebaseConfig && firebaseConfig.projectId
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: firebaseConfig.projectId })
    : null;

const adminAuth = adminApp ? getAuth(adminApp) : null;

const OWNER_BOOTSTRAP_EMAIL = 'tassanaitongyong99@gmail.com';

// Sliding-window in-memory rate limiter per IP + bucket
const rateBuckets = new Map<string, number[]>();
function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucketName}:${ip}`;
    const now = Date.now();
    const recent = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'คำขอมากเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
      });
      return;
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    next();
  };
}

function getAdminSecretStatus() {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim();
  const adminUsername = (process.env.ADMIN_USERNAME || '').trim();
  const adminPassword = (process.env.ADMIN_PASSWORD || '').trim();
  const allConfigured = Boolean(adminEmail && adminUsername && adminPassword);
  const weakDefaultPassword = adminPassword === 'Admin1';
  return {
    configured: allConfigured,
    hasAdminEmail: Boolean(adminEmail),
    hasAdminUsername: Boolean(adminUsername),
    hasAdminPassword: Boolean(adminPassword),
    weakPasswordWarning: weakDefaultPassword
  };
}

async function verifyBearerToken(req: Request): Promise<DecodedIdToken | null> {
  if (!adminAuth) return null;
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192) return null;
  try {
    return await adminAuth.verifyIdToken(idToken);
  } catch {
    return null;
  }
}

function isVerifiedAdminToken(decoded: DecodedIdToken): boolean {
  const email = (decoded.email || '').toLowerCase();
  if (!email) return false;
  if (email === OWNER_BOOTSTRAP_EMAIL && decoded.email_verified === true) {
    return true;
  }
  const configuredAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (configuredAdminEmail && email === configuredAdminEmail) {
    return true;
  }
  return false;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Baseline security headers (avoid X-Frame-Options because AI Studio previews in iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  const apiLimiter = createRateLimiter('api-general', 120, 60_000);
  const authLimiter = createRateLimiter('api-auth', 20, 60_000);

  app.use('/api', apiLimiter);

  // Health & transparent sandbox metadata (never returns secrets)
  app.get('/api/health', (_req, res) => {
    const secretStatus = getAdminSecretStatus();
    res.json({
      ok: true,
      service: 'HG94K Domain & Web Services API',
      adapter: registrarAdapter.getInfo(),
      adminBootstrapConfigured: secretStatus.configured
    });
  });

  // Sandbox domain availability check endpoint
  app.post('/api/domains/check', async (req, res) => {
    try {
      const rawQuery = typeof req.body?.query === 'string' ? req.body.query : '';
      const rawTlds = Array.isArray(req.body?.tlds)
        ? req.body.tlds.filter((t: unknown): t is string => typeof t === 'string' && t.length <= 20)
        : undefined;

      const { label } = normalizeDomainQuery(rawQuery);
      if (!label || !isValidDomainLabel(label)) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_DOMAIN_QUERY',
          message: 'กรุณากรอกชื่อโดเมนภาษาอังกฤษ (a-z, 0-9, -) ความยาว 2–63 ตัวอักษร'
        });
        return;
      }

      const catalog = DEFAULT_TLD_CATALOG.map((item) => ({ ...item }));
      const checkResponse = await registrarAdapter.checkAvailability({
        query: rawQuery,
        tlds: rawTlds,
        catalog
      });

      res.json({
        ok: true,
        ...checkResponse
      });
    } catch {
      res.status(500).json({
        ok: false,
        code: 'CHECK_FAILED',
        message: 'ไม่สามารถตรวจสอบข้อมูลโดเมนชั่วคราวได้'
      });
    }
  });

  // Server-side validation & Sandbox quote computation for domain order requests
  app.post('/api/orders/validate', authLimiter, async (req, res) => {
    const decoded = await verifyBearerToken(req);
    if (!decoded) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'กรุณาเข้าสู่ระบบก่อนส่งคำขอจดทะเบียนโดเมน'
      });
      return;
    }

    const rawDomain = sanitizeText(req.body?.domainName, 120).toLowerCase();
    const tldId = sanitizeText(req.body?.tldId, 32).toLowerCase();
    const yearsNum = Number(req.body?.years);
    const years = Number.isInteger(yearsNum) && yearsNum >= 1 && yearsNum <= 5 ? yearsNum : 1;
    const rawAddons: string[] = Array.isArray(req.body?.addons)
      ? req.body.addons
          .filter((a: unknown): a is string => typeof a === 'string')
          .map((a: string) => sanitizeText(a, 60))
          .slice(0, 6)
      : [];
    const customerNote = sanitizeText(req.body?.customerNote, 400);

    const { label, requestedTld } = normalizeDomainQuery(rawDomain);
    const matchedTld = DEFAULT_TLD_CATALOG.find((item) => item.id === tldId || item.tld === requestedTld);
    if (!label || !isValidDomainLabel(label) || !matchedTld) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_ORDER_PAYLOAD',
        message: 'ข้อมูลโดเมนหรือนามสกุล (TLD) ไม่ถูกต้อง'
      });
      return;
    }

    const unitPrice =
      typeof req.body?.registerPriceThb === 'number' &&
      Number.isFinite(req.body.registerPriceThb) &&
      req.body.registerPriceThb >= 0 &&
      req.body.registerPriceThb <= 1000000
        ? req.body.registerPriceThb
        : matchedTld.registerPriceThb;

    const privacyIncluded =
      typeof req.body?.privacyIncluded === 'boolean'
        ? req.body.privacyIncluded
        : matchedTld.privacyIncluded;

    const quotedPriceThb = calculateOrderQuote(unitPrice, years, rawAddons, privacyIncluded);

    res.json({
      ok: true,
      validated: {
        userId: decoded.uid,
        domainName: `${label}${matchedTld.tld}`,
        tldId: matchedTld.id,
        tld: matchedTld.tld,
        years,
        addons: rawAddons,
        customerNote,
        quotedPriceThb,
        isSandbox: true
      }
    });
  });

  // Verify caller role on backend without trusting client role claims
  app.post('/api/auth/verify-role', authLimiter, async (req, res) => {
    const decoded = await verifyBearerToken(req);
    if (!decoded) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'โทเคนยืนยันตัวตนไม่ถูกต้องหรือหมดอายุ'
      });
      return;
    }

    const verifiedAdmin = isVerifiedAdminToken(decoded);
    const secretStatus = getAdminSecretStatus();
    res.json({
      ok: true,
      uid: decoded.uid,
      verifiedRole: verifiedAdmin ? 'admin' : 'customer',
      weakAdminPasswordWarning: verifiedAdmin && secretStatus.weakPasswordWarning
    });
  });

  // Check Admin Secret bootstrap readiness (never exposes secret values)
  app.get('/api/admin/bootstrap-status', (_req, res) => {
    const status = getAdminSecretStatus();
    res.json({
      ok: true,
      configured: status.configured,
      hasAdminEmail: status.hasAdminEmail,
      hasAdminUsername: status.hasAdminUsername,
      hasAdminPassword: status.hasAdminPassword,
      weakPasswordWarning: status.weakPasswordWarning,
      message: status.configured
        ? 'พบค่า Server Secrets สำหรับบัญชี Admin เริ่มต้นแล้ว'
        : 'ยังไม่ได้ตั้งค่า Server Secrets (ADMIN_EMAIL, ADMIN_USERNAME, ADMIN_PASSWORD) — จะไม่สร้างบัญชี Admin อัตโนมัติจนกว่าจะตั้งค่าครบถ้วน'
    });
  });

  // Server-side Admin Firebase Auth Bootstrap (reads secrets exclusively from process.env)
  app.post('/api/admin/bootstrap', authLimiter, async (_req, res) => {
    const status = getAdminSecretStatus();
    if (!status.configured) {
      res.status(400).json({
        ok: false,
        code: 'ADMIN_SECRETS_NOT_CONFIGURED',
        message:
          'กรุณาตั้งค่า Server Secrets: ADMIN_EMAIL, ADMIN_USERNAME และ ADMIN_PASSWORD ในระบบ Secrets ก่อนทำการสร้างบัญชี Admin เริ่มต้น'
      });
      return;
    }

    if (!firebaseConfig?.apiKey) {
      res.status(500).json({
        ok: false,
        code: 'FIREBASE_NOT_CONFIGURED',
        message: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Firebase ในโปรเจกต์'
      });
      return;
    }

    const adminEmail = process.env.ADMIN_EMAIL!.trim();
    const adminUsername = process.env.ADMIN_USERNAME!.trim();
    const adminPassword = process.env.ADMIN_PASSWORD!.trim();

    try {
      const signUpResp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: adminEmail,
            password: adminPassword,
            returnSecureToken: true
          })
        }
      );

      const signUpData = (await signUpResp.json()) as {
        idToken?: string;
        error?: { message?: string };
      };

      if (!signUpResp.ok) {
        const errCode = signUpData?.error?.message || 'BOOTSTRAP_ERROR';
        if (errCode === 'EMAIL_EXISTS') {
          res.json({
            ok: true,
            status: 'ALREADY_EXISTS',
            weakPasswordWarning: status.weakPasswordWarning,
            message: 'บัญชี Admin เริ่มต้นถูกสร้างไว้ใน Firebase Authentication เรียบร้อยแล้ว'
          });
          return;
        }
        if (errCode === 'OPERATION_NOT_ALLOWED') {
          res.status(400).json({
            ok: false,
            code: 'EMAIL_PASSWORD_PROVIDER_DISABLED',
            message:
              'กรุณาเปิดใช้งาน Email/Password Sign-in Provider ใน Firebase Console -> Authentication -> Sign-in method ก่อน'
          });
          return;
        }
        res.status(400).json({
          ok: false,
          code: 'FIREBASE_BOOTSTRAP_REJECTED',
          message: 'ไม่สามารถสร้างบัญชี Admin เริ่มต้นได้ กรุณาตรวจสอบรูปแบบ ADMIN_EMAIL และความยาวของ ADMIN_PASSWORD (อย่างน้อย 6 ตัวอักษร)'
        });
        return;
      }

      // Set displayName via Identity Toolkit update without returning any token
      if (signUpData.idToken) {
        await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              idToken: signUpData.idToken,
              displayName: adminUsername,
              returnSecureToken: false
            })
          }
        );
      }

      res.json({
        ok: true,
        status: 'CREATED',
        weakPasswordWarning: status.weakPasswordWarning,
        message: 'สร้างบัญชี Admin เริ่มต้นใน Firebase Authentication สำเร็จแล้ว (กรุณาเปลี่ยนรหัสผ่านก่อนใช้งาน Production)'
      });
    } catch {
      res.status(502).json({
        ok: false,
        code: 'BOOTSTRAP_NETWORK_ERROR',
        message: 'ไม่สามารถติดต่อบริการยืนยันตัวตนของ Firebase ได้ในขณะนี้'
      });
    }
  });

  // Unknown API routes return JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'ไม่พบ API Endpoint ที่ร้องขอ' });
  });

  // Vite dev middleware or production static build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HG94K Domain & Web Services server listening on port ${PORT}`);
  });
}

startServer();
