import type { DomainOffering, OrderStatus, UserRole } from './types';

export const DEFAULT_TLD_CATALOG: Omit<DomainOffering, 'updatedAt'>[] = [
  {
    id: 'com',
    tld: '.com',
    category: 'ธุรกิจสากล',
    registerPriceThb: 450,
    renewPriceThb: 490,
    privacyIncluded: true,
    active: true,
    description: 'มาตรฐานสากลสำหรับเว็บไซต์บริษัท ร้านค้าออนไลน์ และแพลตฟอร์มเทคโนโลยี'
  },
  {
    id: 'net',
    tld: '.net',
    category: 'เครือข่ายและเทคโนโลยี',
    registerPriceThb: 520,
    renewPriceThb: 560,
    privacyIncluded: true,
    active: true,
    description: 'เหมาะสำหรับผู้ให้บริการโครงสร้างพื้นฐาน ระบบคลาวด์ และเครือข่ายองค์กร'
  },
  {
    id: 'org',
    tld: '.org',
    category: 'องค์กรและสถาบัน',
    registerPriceThb: 480,
    renewPriceThb: 520,
    privacyIncluded: true,
    active: true,
    description: 'สำหรับสมาคม องค์กรไม่แสวงหากำไร สถาบันการศึกษา และโครงการชุมชน'
  },
  {
    id: 'info',
    tld: '.info',
    category: 'พอร์ทัลข้อมูล',
    registerPriceThb: 390,
    renewPriceThb: 590,
    privacyIncluded: false,
    active: true,
    description: 'เหมาะสำหรับศูนย์ข้อมูลองค์กร คู่มือผลิตภัณฑ์ และฐานความรู้สาธารณะ'
  },
  {
    id: 'co-th',
    tld: '.co.th',
    category: 'ธุรกิจในประเทศไทย',
    registerPriceThb: 850,
    renewPriceThb: 850,
    privacyIncluded: false,
    active: true,
    description: 'โดเมนระดับองค์กรสำหรับนิติบุคคลและเครื่องหมายการค้าที่จดทะเบียนในประเทศไทย'
  }
];

export const SERVICE_ADDON_PRICING: Record<string, { label: string; priceThb: number; perYear: boolean }> = {
  'DNS Management': { label: 'DNS Management (Anycast Routing)', priceThb: 0, perYear: false },
  'Domain Privacy': { label: 'Domain Privacy (WHOIS Protection)', priceThb: 150, perYear: true },
  'Website Setup': { label: 'Website Setup (Corporate Starter)', priceThb: 2500, perYear: false }
};

const RESERVED_SANDBOX_LABELS = new Set([
  'google',
  'facebook',
  'meta',
  'apple',
  'microsoft',
  'amazon',
  'cloudflare',
  'hg94k',
  'example',
  'admin',
  'test',
  'localhost',
  'domain',
  'line',
  'shopee',
  'lazada'
]);

const KNOWN_TLDS = ['.co.th', '.ac.th', '.or.th', '.com', '.net', '.org', '.info', '.th', '.io'];

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function isValidDomainLabel(label: string): boolean {
  if (label.length < 2 || label.length > 63) return false;
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(label);
}

export function normalizeDomainQuery(rawInput: string): { label: string; requestedTld: string | null } {
  const cleaned = sanitizeText(rawInput, 120)
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split('?')[0]
    .trim();

  if (!cleaned) {
    return { label: '', requestedTld: null };
  }

  for (const tld of KNOWN_TLDS) {
    if (cleaned.endsWith(tld) && cleaned.length > tld.length) {
      const base = cleaned.slice(0, -tld.length).replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
      return { label: base, requestedTld: tld };
    }
  }

  const firstSegment = cleaned.split('.')[0] || '';
  const normalized = firstSegment.replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
  return { label: normalized, requestedTld: null };
}

export function evaluateSandboxAvailability(
  label: string,
  tld: string
): { available: boolean; reason: string } {
  const cleanLabel = label.toLowerCase().trim();
  if (!isValidDomainLabel(cleanLabel)) {
    return {
      available: false,
      reason: 'รูปแบบชื่อโดเมนไม่ถูกต้อง (ใช้ตัวอักษรภาษาอังกฤษ a-z, ตัวเลข 0-9 หรือขีดกลาง - ความยาว 2–63 ตัวอักษร)'
    };
  }

  if (RESERVED_SANDBOX_LABELS.has(cleanLabel)) {
    return {
      available: false,
      reason: 'ไม่ว่างในระบบจำลอง (ชื่อสงวนหรือถูกใช้งานแล้วใน Sandbox)'
    };
  }

  // Deterministic pseudo-availability for realistic testing across TLDs:
  // If label ends with "-taken" or "demo" on .com, mark unavailable so users can inspect both states
  if (cleanLabel.endsWith('taken') || (cleanLabel === 'company' && tld === '.com')) {
    return {
      available: false,
      reason: 'ไม่ว่างในระบบจำลอง (มีผู้ถือครองในฐานข้อมูล Sandbox)'
    };
  }

  return {
    available: true,
    reason: 'พร้อมสำหรับส่งคำขอในโหมด Sandbox (ยังไม่ได้ตรวจสอบกับ Registrar จริง)'
  };
}

export function calculateOrderQuote(
  registerPriceThb: number,
  years: number,
  addons: string[],
  privacyIncluded: boolean
): number {
  const safePrice = Number.isFinite(registerPriceThb) && registerPriceThb >= 0 ? registerPriceThb : 0;
  const safeYears = Math.min(5, Math.max(1, Math.floor(Number.isFinite(years) ? years : 1)));
  let total = safePrice * safeYears;

  const uniqueAddons = Array.from(new Set(addons));
  for (const addon of uniqueAddons) {
    const config = SERVICE_ADDON_PRICING[addon];
    if (!config) continue;
    if (addon === 'Domain Privacy' && privacyIncluded) continue;
    total += config.perYear ? config.priceThb * safeYears : config.priceThb;
  }

  return Math.round(total);
}

export function canTransitionOrderStatus(
  current: OrderStatus,
  next: OrderStatus,
  actorRole: UserRole
): boolean {
  if (actorRole === 'customer') {
    return current === 'pending' && next === 'cancelled';
  }
  if (actorRole === 'admin') {
    if (current === 'cancelled') return false;
    return next === 'approved' || next === 'rejected' || next === 'pending';
  }
  return false;
}

export function formatOrderCode(randomSuffix?: string): string {
  const year = new Date().getFullYear();
  const suffix = (randomSuffix || Math.random().toString(36).slice(2, 6)).toUpperCase().replace(/[^A-Z0-9]/g, 'X').slice(0, 6);
  return `HG-${year}-${suffix.padEnd(4, '0')}`;
}

export function tldToId(tld: string): string {
  return tld.replace(/^\./, '').replace(/\./g, '-').toLowerCase();
}
