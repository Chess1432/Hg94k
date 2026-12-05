import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  Plus,
  RefreshCw,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { tldToId } from '../domain/domainLogic';
import type {
  AuditLog,
  DomainOffering,
  DomainOrder,
  OrderStatus,
  UserProfile,
  UserRole,
  UserStatus,
} from '../domain/types';
import {
  deleteDomainOffering,
  fetchAllOrdersForAdmin,
  fetchAllUsersForAdmin,
  fetchAuditLogs,
  fetchDomainCatalog,
  formatThaiDateTime,
  reviewOrderByAdmin,
  seedDefaultDomainsIfEmpty,
  updateUserRoleOrStatusByAdmin,
  upsertDomainOffering,
} from '../services/firestoreService';
import { ConfirmDialog } from '../components/ConfirmDialog';

type AdminTab = 'orders' | 'domains' | 'users' | 'audit';

const PAGE_SIZE = 10;

interface BootstrapStatusResponse {
  configured: boolean;
  hasAdminEmail: boolean;
  hasAdminUsername: boolean;
  hasAdminPassword: boolean;
  weakPasswordWarning: boolean;
  message: string;
}

export function AdminPage() {
  const { firebaseUser, profile, verifiedRole, weakAdminPasswordWarning, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [orders, setOrders] = useState<DomainOrder[]>([]);
  const [domains, setDomains] = useState<DomainOffering[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Bootstrap status
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatusResponse | null>(null);
  const [bootstrapping, setBootstrapping] = useState(false);
  const [bootstrapFeedback, setBootstrapFeedback] = useState('');

  // Orders filter & pagination
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderPage, setOrderPage] = useState(1);

  // Order review modal
  const [reviewTarget, setReviewTarget] = useState<{
    order: DomainOrder;
    decision: 'approved' | 'rejected';
  } | null>(null);
  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Domain add/edit modal & confirm
  const [domainFormOpen, setDomainFormOpen] = useState(false);
  const [editingDomainIsNew, setEditingDomainIsNew] = useState(true);
  const [domainTld, setDomainTld] = useState('');
  const [domainCategory, setDomainCategory] = useState('ธุรกิจสากล');
  const [domainRegPrice, setDomainRegPrice] = useState(450);
  const [domainRenewPrice, setDomainRenewPrice] = useState(490);
  const [domainPrivacy, setDomainPrivacy] = useState(true);
  const [domainActive, setDomainActive] = useState(true);
  const [domainDesc, setDomainDesc] = useState('');
  const [domainSaveBusy, setDomainSaveBusy] = useState(false);

  const [domainConfirm, setDomainConfirm] = useState<{
    type: 'toggle' | 'delete';
    item: DomainOffering;
  } | null>(null);
  const [domainConfirmBusy, setDomainConfirmBusy] = useState(false);

  // User role/status confirmation
  const [userConfirm, setUserConfirm] = useState<{
    user: UserProfile;
    nextRole: UserRole;
    nextStatus: UserStatus;
  } | null>(null);
  const [userConfirmBusy, setUserConfirmBusy] = useState(false);
  const [userPage, setUserPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);

  const actor = useMemo(
    () => ({
      uid: firebaseUser?.uid || '',
      name: profile?.displayName || firebaseUser?.displayName || firebaseUser?.email || 'Admin',
    }),
    [firebaseUser, profile]
  );

  const loadAllAdminData = useCallback(async () => {
    if (!firebaseUser || verifiedRole !== 'admin') return;
    setLoading(true);
    setErrorMsg('');
    try {
      await seedDefaultDomainsIfEmpty(actor);
      const [ordersList, domainsList, usersList, logsList, bootResp] = await Promise.all([
        fetchAllOrdersForAdmin(),
        fetchDomainCatalog(),
        fetchAllUsersForAdmin(),
        fetchAuditLogs(),
        fetch('/api/admin/bootstrap-status').then((r) => r.json() as Promise<BootstrapStatusResponse>),
      ]);
      setOrders(ordersList);
      setDomains(domainsList);
      setUsers(usersList);
      setAuditLogs(logsList);
      setBootstrapStatus(bootResp);
    } catch {
      setErrorMsg('ไม่สามารถโหลดข้อมูลหลังบ้านได้ กรุณาตรวจสอบสิทธิ์ผู้ดูแลระบบและการเชื่อมต่อ Firestore');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, verifiedRole, actor]);

  useEffect(() => {
    if (!authLoading && firebaseUser && verifiedRole === 'admin') {
      void loadAllAdminData();
    }
  }, [authLoading, firebaseUser, verifiedRole, loadAllAdminData]);

  // KPI calculations
  const kpis = useMemo(() => {
    const pendingCount = orders.filter((o) => o.status === 'pending').length;
    const approvedOrders = orders.filter((o) => o.status === 'approved');
    const approvedTotalThb = approvedOrders.reduce((acc, o) => acc + (o.quotedPriceThb || 0), 0);
    return {
      members: users.length,
      domains: domains.length,
      totalOrders: orders.length,
      pendingOrders: pendingCount,
      approvedCount: approvedOrders.length,
      approvedTotalThb,
    };
  }, [orders, domains, users]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false;
      if (!q) return true;
      return (
        o.domainName.toLowerCase().includes(q) ||
        o.orderCode.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  const orderTotalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const pagedOrders = filteredOrders.slice((orderPage - 1) * PAGE_SIZE, orderPage * PAGE_SIZE);

  const userTotalPages = Math.max(1, Math.ceil(users.length / PAGE_SIZE));
  const pagedUsers = users.slice((userPage - 1) * PAGE_SIZE, userPage * PAGE_SIZE);

  const auditTotalPages = Math.max(1, Math.ceil(auditLogs.length / PAGE_SIZE));
  const pagedAudits = auditLogs.slice((auditPage - 1) * PAGE_SIZE, auditPage * PAGE_SIZE);

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-4">
        <div className="h-10 w-72 bg-slate-200 rounded-lg animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-24 bg-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login?redirect=/admin" replace />;
  }

  if (verifiedRole !== 'admin') {
    return (
      <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-lg bg-red-50 text-red-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">จำกัดสิทธิ์เฉพาะผู้ดูแลระบบ</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            บัญชีปัจจุบันของคุณ ({firebaseUser.email}) อยู่ในสถานะลูกค้าทั่วไป ไม่สามารถเข้าถึงระบบจัดการหลังบ้านได้
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              to="/account"
              className="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg"
            >
              ไปยังบัญชีลูกค้า
            </Link>
            <Link
              to="/"
              className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-lg"
            >
              กลับหน้าแรก
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleRunBootstrap = async () => {
    setBootstrapping(true);
    setBootstrapFeedback('');
    try {
      const resp = await fetch('/api/admin/bootstrap', { method: 'POST' });
      const data = (await resp.json()) as { message?: string };
      setBootstrapFeedback(data.message || 'ดำเนินการตรวจสอบแล้ว');
      const statusResp = await fetch('/api/admin/bootstrap-status').then(
        (r) => r.json() as Promise<BootstrapStatusResponse>
      );
      setBootstrapStatus(statusResp);
    } catch {
      setBootstrapFeedback('ไม่สามารถติดต่อ Backend เพื่อตรวจสอบบัญชี Admin ได้');
    } finally {
      setBootstrapping(false);
    }
  };

  const handleConfirmOrderReview = async () => {
    if (!reviewTarget?.order.id) return;
    setReviewBusy(true);
    try {
      await reviewOrderByAdmin({
        orderId: reviewTarget.order.id,
        orderCode: reviewTarget.order.orderCode,
        domainName: reviewTarget.order.domainName,
        status: reviewTarget.decision,
        adminNote: adminNoteInput,
        actor,
      });
      setReviewTarget(null);
      setAdminNoteInput('');
      await loadAllAdminData();
    } catch {
      setErrorMsg('ไม่สามารถอัปเดตสถานะคำขอได้');
    } finally {
      setReviewBusy(false);
    }
  };

  const openNewDomainForm = () => {
    setEditingDomainIsNew(true);
    setDomainTld('');
    setDomainCategory('ธุรกิจสากล');
    setDomainRegPrice(450);
    setDomainRenewPrice(490);
    setDomainPrivacy(true);
    setDomainActive(true);
    setDomainDesc('');
    setDomainFormOpen(true);
  };

  const openEditDomainForm = (item: DomainOffering) => {
    setEditingDomainIsNew(false);
    setDomainTld(item.tld);
    setDomainCategory(item.category);
    setDomainRegPrice(item.registerPriceThb);
    setDomainRenewPrice(item.renewPriceThb);
    setDomainPrivacy(item.privacyIncluded);
    setDomainActive(item.active);
    setDomainDesc(item.description);
    setDomainFormOpen(true);
  };

  const handleSaveDomainForm = async (e: FormEvent) => {
    e.preventDefault();
    const formattedTld = domainTld.startsWith('.') ? domainTld.trim().toLowerCase() : `.${domainTld.trim().toLowerCase()}`;
    if (!/^\.[a-z0-9.]+$/.test(formattedTld)) {
      setErrorMsg('รูปแบบ TLD ไม่ถูกต้อง เช่น .com หรือ .co.th');
      return;
    }
    setDomainSaveBusy(true);
    try {
      await upsertDomainOffering(
        {
          id: tldToId(formattedTld),
          tld: formattedTld,
          category: domainCategory,
          registerPriceThb: Number(domainRegPrice),
          renewPriceThb: Number(domainRenewPrice),
          privacyIncluded: domainPrivacy,
          active: domainActive,
          description: domainDesc,
        },
        editingDomainIsNew,
        actor
      );
      setDomainFormOpen(false);
      await loadAllAdminData();
    } catch {
      setErrorMsg('ไม่สามารถบันทึกข้อมูลโดเมนได้ กรุณาตรวจสอบข้อมูลอีกครั้ง');
    } finally {
      setDomainSaveBusy(false);
    }
  };

  const handleConfirmDomainAction = async () => {
    if (!domainConfirm) return;
    setDomainConfirmBusy(true);
    try {
      if (domainConfirm.type === 'toggle') {
        await upsertDomainOffering(
          {
            ...domainConfirm.item,
            active: !domainConfirm.item.active,
          },
          false,
          actor
        );
      } else {
        await deleteDomainOffering(domainConfirm.item.id, domainConfirm.item.tld, actor);
      }
      setDomainConfirm(null);
      await loadAllAdminData();
    } catch {
      setErrorMsg('ไม่สามารถอัปเดตรายการโดเมนได้');
    } finally {
      setDomainConfirmBusy(false);
    }
  };

  const handleConfirmUserChange = async () => {
    if (!userConfirm) return;
    setUserConfirmBusy(true);
    try {
      await updateUserRoleOrStatusByAdmin({
        targetUid: userConfirm.user.uid,
        targetEmail: userConfirm.user.email,
        role: userConfirm.nextRole,
        status: userConfirm.nextStatus,
        actor,
      });
      setUserConfirm(null);
      await loadAllAdminData();
    } catch {
      setErrorMsg('ไม่สามารถอัปเดตสิทธิ์สมาชิกได้');
    } finally {
      setUserConfirmBusy(false);
    }
  };

  return (
    <div className="py-8 lg:py-12 bg-slate-50 min-h-[80vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-800">HG94K Admin Console</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              ระบบจัดการหลังบ้าน (Sandbox)
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void loadAllAdminData()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            รีเฟรชข้อมูลทั้งหมด
          </button>
        </div>

        {/* Weak Password & Server Secrets Status */}
        {(weakAdminPasswordWarning || bootstrapStatus?.weakPasswordWarning) && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-950 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-bold">คำเตือนด้านความปลอดภัย: ตรวจพบรหัสผ่านทดสอบ Admin1 ใน Secrets</p>
              <p className="text-xs text-amber-900">
                รหัสผ่านทดสอบเป็นรหัสผ่านที่อ่อนแอ ต้องเปลี่ยนค่า ADMIN_PASSWORD ใน Server Secrets และใน Firebase Auth ก่อนเปิดใช้งาน Production
              </p>
            </div>
          </div>
        )}

        {bootstrapStatus && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900">
                สถานะการตั้งค่าบัญชี Admin เริ่มต้นผ่าน Server Secrets
              </p>
              <p className="text-xs text-slate-600">{bootstrapStatus.message}</p>
              {bootstrapFeedback && (
                <p className="text-xs font-semibold text-blue-800 pt-1">{bootstrapFeedback}</p>
              )}
            </div>
            <button
              type="button"
              disabled={bootstrapping}
              onClick={() => void handleRunBootstrap()}
              className="px-4 py-2 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {bootstrapping ? 'กำลังตรวจสอบ...' : 'ตรวจสอบ / Bootstrap บัญชี Admin'}
            </button>
          </div>
        )}

        {/* KPI Summary Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-slate-500">สมาชิกทั้งหมด</p>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-slate-900 mt-1">
              {kpis.members}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-slate-500">โดเมน (TLD) ในระบบ</p>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-slate-900 mt-1">
              {kpis.domains}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-slate-500">คำขอทั้งหมด</p>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-slate-900 mt-1">
              {kpis.totalOrders}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-semibold text-amber-700">คำขอรอตรวจสอบ</p>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-amber-700 mt-1">
              {kpis.pendingOrders}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 col-span-2 md:col-span-1">
            <p className="text-xs font-semibold text-emerald-700">อนุมัติแล้ว ({kpis.approvedCount} คำขอ)</p>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-emerald-700 mt-1">
              ฿{kpis.approvedTotalThb.toLocaleString('th-TH')}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-5 py-4 text-sm flex items-center justify-between gap-4">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg('')}
              className="text-xs font-semibold underline cursor-pointer"
            >
              ปิด
            </button>
          </div>
        )}

        {/* Admin Navigation Tabs */}
        <div role="tablist" aria-label="หมวดหมู่การจัดการหลังบ้าน" className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'orders'}
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-blue-800 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Clock className="w-4 h-4" aria-hidden="true" />
            คำขอจดโดเมน ({orders.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'domains'}
            onClick={() => setActiveTab('domains')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'domains'
                ? 'bg-blue-800 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Globe className="w-4 h-4" aria-hidden="true" />
            จัดการโดเมนและราคา ({domains.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'users'}
            onClick={() => setActiveTab('users')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'users'
                ? 'bg-blue-800 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" aria-hidden="true" />
            รายชื่อสมาชิก ({users.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'audit'}
            onClick={() => setActiveTab('audit')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-blue-800 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            Audit Log ({auditLogs.length})
          </button>
        </div>

        {/* Main Content Panel */}
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : activeTab === 'orders' ? (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'pending', 'approved', 'rejected', 'cancelled'] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => {
                      setOrderFilter(statusKey);
                      setOrderPage(1);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      orderFilter === statusKey
                        ? 'bg-blue-800 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {statusKey === 'all'
                      ? 'ทั้งหมด'
                      : statusKey === 'pending'
                        ? 'รอตรวจสอบ'
                        : statusKey === 'approved'
                          ? 'อนุมัติแล้ว'
                          : statusKey === 'rejected'
                            ? 'ปฏิเสธแล้ว'
                            : 'ยกเลิกแล้ว'}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => {
                  setOrderSearch(e.target.value);
                  setOrderPage(1);
                }}
                placeholder="ค้นหารหัสคำขอ โดเมน หรืออีเมลลูกค้า..."
                className="px-3.5 py-2 border border-slate-200 rounded-lg text-sm w-full md:w-72 focus:outline-none focus:border-blue-700"
              />
            </div>

            {pagedOrders.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                ไม่พบคำขอจดโดเมนที่ตรงกับเงื่อนไข
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-5">รหัส / โดเมน</th>
                      <th className="py-3.5 px-4">ลูกค้า</th>
                      <th className="py-3.5 px-4 text-right">ราคา Sandbox</th>
                      <th className="py-3.5 px-4">สถานะ</th>
                      <th className="py-3.5 px-4">วันที่ส่ง</th>
                      <th className="py-3.5 px-5 text-right">การจัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {pagedOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5">
                          <p className="font-mono font-bold text-slate-900">{order.domainName}</p>
                          <p className="font-mono text-xs text-slate-500">
                            {order.orderCode} · {order.years} ปี
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-900">{order.customerName}</p>
                          <p className="text-xs font-mono text-slate-500">{order.customerEmail}</p>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          ฿{order.quotedPriceThb.toLocaleString('th-TH')}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {order.status === 'pending' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              รอตรวจสอบ
                            </span>
                          )}
                          {order.status === 'approved' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              อนุมัติแล้ว
                            </span>
                          )}
                          {order.status === 'rejected' && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              ปฏิเสธแล้ว
                            </span>
                          )}
                          {order.status === 'cancelled' && (
                            <span className="text-xs font-semibold text-slate-500">ยกเลิกแล้ว</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatThaiDateTime(order.createdAt)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          {order.status !== 'cancelled' ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewTarget({ order, decision: 'approved' });
                                  setAdminNoteInput(order.adminNote || '');
                                }}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg cursor-pointer"
                              >
                                อนุมัติ
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewTarget({ order, decision: 'rejected' });
                                  setAdminNoteInput(order.adminNote || '');
                                }}
                                className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                              >
                                ปฏิเสธ
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <PaginationBar
              page={orderPage}
              totalPages={orderTotalPages}
              onChange={setOrderPage}
            />
          </div>
        ) : activeTab === 'domains' ? (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">รายการโดเมนและราคา Sandbox</h2>
                <p className="text-xs text-slate-500">
                  แก้ไขราคา เพิ่ม TLD ใหม่ หรือปิดใช้งาน TLD ชั่วคราว
                </p>
              </div>
              <button
                type="button"
                onClick={openNewDomainForm}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                เพิ่ม TLD ใหม่
              </button>
            </div>

            {domains.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">ยังไม่มีรายการ TLD ในระบบ</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-5">TLD</th>
                      <th className="py-3.5 px-4">หมวดหมู่</th>
                      <th className="py-3.5 px-4 text-right">จดใหม่/ปี</th>
                      <th className="py-3.5 px-4 text-right">ต่ออายุ/ปี</th>
                      <th className="py-3.5 px-4 text-center">สถานะ</th>
                      <th className="py-3.5 px-5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {domains.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 font-mono font-bold text-blue-900">{item.tld}</td>
                        <td className="py-3.5 px-4 text-slate-700">{item.category}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
                          ฿{item.registerPriceThb.toLocaleString('th-TH')}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600">
                          ฿{item.renewPriceThb.toLocaleString('th-TH')}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`text-xs font-semibold ${
                              item.active ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {item.active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => openEditDomainForm(item)}
                            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                          >
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            onClick={() => setDomainConfirm({ type: 'toggle', item })}
                            className="px-3 py-1.5 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                          >
                            {item.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDomainConfirm({ type: 'delete', item })}
                            className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                          >
                            ลบ
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeTab === 'users' ? (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">รายชื่อสมาชิกและสิทธิ์ (ไม่แสดงรหัสผ่านหรือ Token)</h2>
            </div>
            {pagedUsers.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">ยังไม่มีข้อมูลสมาชิกในระบบ</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-5">ชื่อ-นามสกุล</th>
                      <th className="py-3.5 px-4">อีเมล</th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">สถานะ</th>
                      <th className="py-3.5 px-5 text-right">ปรับสิทธิ์</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {pagedUsers.map((u) => {
                      const isSelf = u.uid === firebaseUser.uid;
                      return (
                        <tr key={u.uid} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-5">
                            <p className="font-semibold text-slate-900">{u.displayName}</p>
                            {u.company && <p className="text-xs text-slate-500">{u.company}</p>}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-700">{u.email}</td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`font-mono text-xs font-bold ${
                                u.role === 'admin' ? 'text-blue-800' : 'text-slate-700'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span className={u.status === 'active' ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                              {u.status === 'active' ? 'ใช้งานปกติ' : 'ระงับชั่วคราว'}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            {isSelf ? (
                              <span className="text-xs text-slate-400">บัญชีปัจจุบัน</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setUserConfirm({
                                    user: u,
                                    nextRole: u.role === 'admin' ? 'customer' : 'admin',
                                    nextStatus: u.status,
                                  })
                                }
                                className="px-3 py-1.5 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                              >
                                {u.role === 'admin' ? 'เปลี่ยนเป็น customer' : 'ตั้งเป็น admin'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationBar page={userPage} totalPages={userTotalPages} onChange={setUserPage} />
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">
                Audit Log (บันทึกผู้กระทำ รายการ และเวลาแบบไม่สามารถแก้ไขได้)
              </h2>
            </div>
            {pagedAudits.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">ยังไม่มีบันทึก Audit Log</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-5">เวลา</th>
                      <th className="py-3.5 px-4">ผู้ดำเนินการ</th>
                      <th className="py-3.5 px-4">การกระทำ</th>
                      <th className="py-3.5 px-5">รายละเอียด</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {pagedAudits.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatThaiDateTime(log.createdAt)}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {log.actorName}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-blue-800 whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="py-3.5 px-5 text-xs text-slate-700">{log.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationBar page={auditPage} totalPages={auditTotalPages} onChange={setAuditPage} />
          </div>
        )}
      </div>

      {/* Order Approve/Reject Confirmation Dialog */}
      {reviewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {reviewTarget.decision === 'approved' ? 'ยืนยันอนุมัติคำขอ (Sandbox)' : 'ยืนยันปฏิเสธคำขอ'}
            </h3>
            <p className="text-sm text-slate-600">
              รหัสคำขอ <span className="font-mono font-bold">{reviewTarget.order.orderCode}</span> สำหรับ{' '}
              <span className="font-mono font-bold">{reviewTarget.order.domainName}</span>
            </p>
            <div>
              <label htmlFor="admin-review-note" className="block text-xs font-semibold text-slate-700 mb-1">
                หมายเหตุผู้ดูแลระบบ (จะแสดงให้ลูกค้าเห็นในหน้าบัญชี)
              </label>
              <textarea
                id="admin-review-note"
                rows={3}
                maxLength={400}
                value={adminNoteInput}
                onChange={(e) => setAdminNoteInput(e.target.value)}
                placeholder="ระบุหมายเหตุการตรวจสอบ..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={reviewBusy}
                onClick={() => setReviewTarget(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={reviewBusy}
                onClick={() => void handleConfirmOrderReview()}
                className={`px-4 py-2 text-sm font-semibold text-white rounded-lg cursor-pointer ${
                  reviewTarget.decision === 'approved'
                    ? 'bg-blue-800 hover:bg-blue-900'
                    : 'bg-red-700 hover:bg-red-800'
                }`}
              >
                {reviewBusy ? 'กำลังบันทึก...' : reviewTarget.decision === 'approved' ? 'ยืนยันอนุมัติ' : 'ยืนยันปฏิเสธ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Domain Add/Edit Modal */}
      {domainFormOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveDomainForm}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">
              {editingDomainIsNew ? 'เพิ่มนามสกุลโดเมน (TLD) ใหม่' : `แก้ไขข้อมูล ${domainTld}`}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="dom-tld" className="block text-xs font-semibold text-slate-700 mb-1">
                  นามสกุล (เช่น .io)
                </label>
                <input
                  id="dom-tld"
                  type="text"
                  required
                  disabled={!editingDomainIsNew}
                  value={domainTld}
                  onChange={(e) => setDomainTld(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono disabled:bg-slate-100"
                />
              </div>
              <div>
                <label htmlFor="dom-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                  หมวดหมู่
                </label>
                <input
                  id="dom-cat"
                  type="text"
                  required
                  maxLength={40}
                  value={domainCategory}
                  onChange={(e) => setDomainCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label htmlFor="dom-reg" className="block text-xs font-semibold text-slate-700 mb-1">
                  ราคาจดใหม่ (บาท)
                </label>
                <input
                  id="dom-reg"
                  type="number"
                  required
                  min={0}
                  max={1000000}
                  value={domainRegPrice}
                  onChange={(e) => setDomainRegPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="dom-ren" className="block text-xs font-semibold text-slate-700 mb-1">
                  ราคาต่ออายุ (บาท)
                </label>
                <input
                  id="dom-ren"
                  type="number"
                  required
                  min={0}
                  max={1000000}
                  value={domainRenewPrice}
                  onChange={(e) => setDomainRenewPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="dom-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                คำอธิบาย
              </label>
              <textarea
                id="dom-desc"
                rows={2}
                maxLength={300}
                value={domainDesc}
                onChange={(e) => setDomainDesc(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>

            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={domainPrivacy}
                  onChange={(e) => setDomainPrivacy(e.target.checked)}
                />
                รวม WHOIS Privacy
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={domainActive}
                  onChange={(e) => setDomainActive(e.target.checked)}
                />
                เปิดใช้งาน
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDomainFormOpen(false)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={domainSaveBusy}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg cursor-pointer disabled:opacity-60"
              >
                {domainSaveBusy ? 'กำลังบันทึก...' : 'บันทึกข้อมูลโดเมน'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(domainConfirm)}
        title={domainConfirm?.type === 'delete' ? 'ยืนยันลบรายการ TLD' : 'ยืนยันเปลี่ยนสถานะ TLD'}
        description={
          domainConfirm?.type === 'delete'
            ? `ต้องการลบ ${domainConfirm.item.tld} ออกจากแค็ตตาล็อกหรือไม่?`
            : `ต้องการ${domainConfirm?.item.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}โดเมน ${domainConfirm?.item.tld || ''} ใช่หรือไม่?`
        }
        tone={domainConfirm?.type === 'delete' ? 'danger' : 'primary'}
        busy={domainConfirmBusy}
        onConfirm={() => void handleConfirmDomainAction()}
        onCancel={() => setDomainConfirm(null)}
      />

      <ConfirmDialog
        open={Boolean(userConfirm)}
        title="ยืนยันการเปลี่ยนสิทธิ์ผู้ใช้งาน"
        description={`ต้องการเปลี่ยนสิทธิ์ของ ${userConfirm?.user.email || ''} เป็น ${userConfirm?.nextRole || ''} ใช่หรือไม่?`}
        busy={userConfirmBusy}
        onConfirm={() => void handleConfirmUserChange()}
        onCancel={() => setUserConfirm(null)}
      />
    </div>
  );
}

function PaginationBar({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (next: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
      <span className="tabular-nums">
        หน้า {page} จาก {totalPages}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
        >
          ก่อนหน้า
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
        >
          ถัดไป
        </button>
      </div>
    </div>
  );
}
