import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type QueryConstraint,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestoreError';
import {
  DEFAULT_TLD_CATALOG,
  formatOrderCode,
  sanitizeText,
  tldToId,
} from '../domain/domainLogic';
import type {
  AuditLog,
  DomainOffering,
  DomainOrder,
  OrderStatus,
  UserProfile,
  UserRole,
  UserStatus,
} from '../domain/types';

export async function fetchDomainCatalog(): Promise<DomainOffering[]> {
  try {
    const snap = await getDocs(collection(db, 'domains'));
    if (snap.empty) {
      return DEFAULT_TLD_CATALOG.map((item) => ({ ...item }));
    }
    const list: DomainOffering[] = [];
    snap.forEach((d) => {
      const data = d.data() as DomainOffering;
      list.push({ ...data, id: d.id });
    });
    return list.sort((a, b) => a.registerPriceThb - b.registerPriceThb);
  } catch (error) {
    // Public fallback to sandbox defaults only if read fails before initialization
    console.warn('Unable to load /domains from Firestore, using Sandbox defaults:', error);
    return DEFAULT_TLD_CATALOG.map((item) => ({ ...item }));
  }
}

export async function seedDefaultDomainsIfEmpty(actor: { uid: string; name: string }): Promise<void> {
  const path = 'domains';
  try {
    const snap = await getDocs(collection(db, path));
    if (!snap.empty) return;
    for (const item of DEFAULT_TLD_CATALOG) {
      await setDoc(doc(db, path, item.id), {
        ...item,
        updatedAt: serverTimestamp(),
      });
    }
    await createAuditLog({
      actorUid: actor.uid,
      actorName: actor.name,
      action: 'CATALOG_SEEDED',
      targetCollection: 'domains',
      targetId: 'default-tlds',
      summary: 'เริ่มต้นรายการนามสกุลโดเมนมาตรฐาน (.com, .net, .org, .info, .co.th) ใน Sandbox',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertDomainOffering(
  offering: Omit<DomainOffering, 'updatedAt'>,
  isNew: boolean,
  actor: { uid: string; name: string }
): Promise<void> {
  const id = tldToId(offering.tld);
  const path = `domains/${id}`;
  const payload = {
    id,
    tld: sanitizeText(offering.tld.toLowerCase(), 20),
    category: sanitizeText(offering.category, 40),
    registerPriceThb: Math.max(0, Math.round(offering.registerPriceThb)),
    renewPriceThb: Math.max(0, Math.round(offering.renewPriceThb)),
    privacyIncluded: Boolean(offering.privacyIncluded),
    active: Boolean(offering.active),
    description: sanitizeText(offering.description, 300),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'domains', id), payload);
    } else {
      await updateDoc(doc(db, 'domains', id), {
        tld: payload.tld,
        category: payload.category,
        registerPriceThb: payload.registerPriceThb,
        renewPriceThb: payload.renewPriceThb,
        privacyIncluded: payload.privacyIncluded,
        active: payload.active,
        description: payload.description,
        updatedAt: serverTimestamp(),
      });
    }

    await createAuditLog({
      actorUid: actor.uid,
      actorName: actor.name,
      action: isNew ? 'DOMAIN_CREATED' : 'DOMAIN_UPDATED',
      targetCollection: 'domains',
      targetId: id,
      summary: `${isNew ? 'เพิ่ม' : 'แก้ไข'}โดเมน ${payload.tld} (ราคาเริ่มต้น ฿${payload.registerPriceThb}, สถานะ ${payload.active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'})`,
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteDomainOffering(
  domainId: string,
  tld: string,
  actor: { uid: string; name: string }
): Promise<void> {
  const path = `domains/${domainId}`;
  try {
    await deleteDoc(doc(db, 'domains', domainId));
    await createAuditLog({
      actorUid: actor.uid,
      actorName: actor.name,
      action: 'DOMAIN_DELETED',
      targetCollection: 'domains',
      targetId: domainId,
      summary: `ลบรายการนามสกุลโดเมน ${tld} ออกจากระบบ`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitDomainOrder(params: {
  userId: string;
  customerEmail: string;
  customerName: string;
  domainName: string;
  tldId: string;
  tld: string;
  years: number;
  quotedPriceThb: number;
  addons: string[];
  customerNote?: string;
}): Promise<DomainOrder> {
  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const orderCode = formatOrderCode();
  const path = `orders/${orderId}`;

  const payload: Omit<DomainOrder, 'id'> = {
    orderCode,
    userId: params.userId,
    customerEmail: sanitizeText(params.customerEmail, 160),
    customerName: sanitizeText(params.customerName, 100) || 'ลูกค้า HG94K',
    domainName: sanitizeText(params.domainName.toLowerCase(), 120),
    tldId: sanitizeText(params.tldId, 32),
    tld: sanitizeText(params.tld.toLowerCase(), 20),
    years: Math.min(5, Math.max(1, Math.floor(params.years))),
    quotedPriceThb: Math.max(0, Math.round(params.quotedPriceThb)),
    addons: params.addons.slice(0, 6).map((a) => sanitizeText(a, 60)),
    status: 'pending',
    isSandbox: true,
    customerNote: sanitizeText(params.customerNote || '', 400),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    return { id: orderId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCustomerOrders(userId: string): Promise<DomainOrder[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as DomainOrder), id: d.id }));
  } catch (error) {
    // Fallback without orderBy if composite index isn't created yet
    try {
      const qSimple = query(collection(db, path), where('userId', '==', userId), limit(100));
      const snapSimple = await getDocs(qSimple);
      const rows = snapSimple.docs.map((d) => ({ ...(d.data() as DomainOrder), id: d.id }));
      return rows.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
    } catch (innerError) {
      handleFirestoreError(innerError || error, OperationType.LIST, path);
    }
  }
}

export async function cancelCustomerOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllOrdersForAdmin(): Promise<DomainOrder[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as DomainOrder), id: d.id }));
  } catch (error) {
    try {
      const snap = await getDocs(query(collection(db, path), limit(200)));
      const rows = snap.docs.map((d) => ({ ...(d.data() as DomainOrder), id: d.id }));
      return rows.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
    } catch (innerError) {
      handleFirestoreError(innerError || error, OperationType.LIST, path);
    }
  }
}

export async function reviewOrderByAdmin(params: {
  orderId: string;
  orderCode: string;
  domainName: string;
  status: Extract<OrderStatus, 'approved' | 'rejected'>;
  adminNote: string;
  actor: { uid: string; name: string };
}): Promise<void> {
  const path = `orders/${params.orderId}`;
  const cleanNote = sanitizeText(params.adminNote, 400);
  try {
    await updateDoc(doc(db, 'orders', params.orderId), {
      status: params.status,
      adminNote: cleanNote,
      updatedAt: serverTimestamp(),
    });

    await createAuditLog({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      action: params.status === 'approved' ? 'ORDER_APPROVED' : 'ORDER_REJECTED',
      targetCollection: 'orders',
      targetId: params.orderId,
      summary: `${params.status === 'approved' ? 'อนุมัติ' : 'ปฏิเสธ'}คำขอ ${params.orderCode} (${params.domainName})${cleanNote ? ` — หมายเหตุ: ${cleanNote}` : ''}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }));
    return rows.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserRoleOrStatusByAdmin(params: {
  targetUid: string;
  targetEmail: string;
  role: UserRole;
  status: UserStatus;
  actor: { uid: string; name: string };
}): Promise<void> {
  const path = `users/${params.targetUid}`;
  try {
    await updateDoc(doc(db, 'users', params.targetUid), {
      role: params.role,
      status: params.status,
      updatedAt: serverTimestamp(),
    });

    await createAuditLog({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      action: 'USER_UPDATED',
      targetCollection: 'users',
      targetId: params.targetUid,
      summary: `อัปเดตสิทธิ์บัญชี ${params.targetEmail} เป็น role=${params.role}, status=${params.status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCustomerProfile(
  uid: string,
  data: { displayName: string; company: string; phone: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeText(data.displayName, 100) || 'ผู้ใช้งาน HG94K',
      company: sanitizeText(data.company, 120),
      phone: sanitizeText(data.phone, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAuditLog(entry: Omit<AuditLog, 'id' | 'createdAt'>): Promise<void> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `auditLogs/${logId}`;
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      actorUid: sanitizeText(entry.actorUid, 128),
      actorName: sanitizeText(entry.actorName, 100) || 'Admin',
      action: sanitizeText(entry.action, 60),
      targetCollection: entry.targetCollection,
      targetId: sanitizeText(entry.targetId, 128),
      summary: sanitizeText(entry.summary, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAuditLogs(maxItems = 150): Promise<AuditLog[]> {
  const path = 'auditLogs';
  try {
    const constraints: QueryConstraint[] = [orderBy('createdAt', 'desc'), limit(maxItems)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    return snap.docs.map((d) => ({ ...(d.data() as AuditLog), id: d.id }));
  } catch (error) {
    try {
      const snap = await getDocs(query(collection(db, path), limit(maxItems)));
      const rows = snap.docs.map((d) => ({ ...(d.data() as AuditLog), id: d.id }));
      return rows.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
    } catch (innerError) {
      handleFirestoreError(innerError || error, OperationType.LIST, path);
    }
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function getMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function formatThaiDateTime(ts: unknown): string {
  const ms = getMillis(ts);
  if (!ms) return 'กำลังบันทึก...';
  return new Intl.DateTimeFormat('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}
