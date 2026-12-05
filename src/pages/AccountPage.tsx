import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CheckCircle2, Clock, RefreshCw, Search, ShieldAlert, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { DomainOrder, OrderStatus } from '../domain/types';
import {
  cancelCustomerOrder,
  fetchCustomerOrders,
  formatThaiDateTime,
  updateCustomerProfile,
} from '../services/firestoreService';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SandboxBanner } from '../components/SandboxBanner';

function renderOrderStatus(status: OrderStatus) {
  switch (status) {
    case 'approved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          อนุมัติคำขอแล้ว (Sandbox)
        </span>
      );
    case 'rejected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
          ปฏิเสธคำขอ
        </span>
      );
    case 'cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
          ยกเลิกโดยลูกค้า
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          รอผู้ดูแลตรวจสอบ
        </span>
      );
  }
}

export function AccountPage() {
  const { firebaseUser, profile, verifiedRole, loading: authLoading, refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [orders, setOrders] = useState<DomainOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [cancelTarget, setCancelTarget] = useState<DomainOrder | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setCompany(profile.company || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  const loadOrders = useCallback(async () => {
    if (!firebaseUser) return;
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const list = await fetchCustomerOrders(firebaseUser.uid);
      setOrders(list);
    } catch {
      setOrdersError('ไม่สามารถโหลดประวัติคำขอจดโดเมนได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setOrdersLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (firebaseUser) {
      void loadOrders();
    }
  }, [firebaseUser, loadOrders]);

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 space-y-4">
        <div className="h-10 w-64 bg-slate-200 rounded-lg animate-pulse" />
        <div className="h-64 bg-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login?redirect=/account" replace />;
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      await updateCustomerProfile(firebaseUser.uid, { displayName, company, phone });
      await refreshProfile();
      setProfileFeedback({ type: 'ok', text: 'บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว' });
    } catch {
      setProfileFeedback({ type: 'err', text: 'ไม่สามารถบันทึกข้อมูลโปรไฟล์ได้' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget?.id) return;
    setCancelling(true);
    try {
      await cancelCustomerOrder(cancelTarget.id);
      setCancelTarget(null);
      await loadOrders();
    } catch {
      setOrdersError('ไม่สามารถยกเลิกคำขอได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="py-10 lg:py-14 bg-slate-50 min-h-[75vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-800">บัญชีลูกค้า HG94K</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              ข้อมูลโปรไฟล์และประวัติคำขอโดเมน
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {verifiedRole === 'admin' && (
              <Link
                to="/admin"
                className="px-4 py-2 text-sm font-semibold text-blue-900 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
              >
                ไปยังหลังบ้าน Admin
              </Link>
            )}
            <Link
              to="/domains"
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap"
            >
              ส่งคำขอโดเมนใหม่
            </Link>
          </div>
        </div>

        <SandboxBanner compact />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Profile Card */}
          <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-base font-bold text-slate-900">ข้อมูลผู้ใช้งาน</h2>
              <p className="text-xs text-slate-500 mt-1">
                สิทธิ์การใช้งาน: <span className="font-mono font-semibold text-blue-800">{verifiedRole}</span>
              </p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">อีเมลบัญชี</label>
                <p className="text-sm font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 truncate">
                  {firebaseUser.email}
                </p>
              </div>

              <div>
                <label htmlFor="acc-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อ-นามสกุล
                </label>
                <input
                  id="acc-name"
                  type="text"
                  required
                  maxLength={100}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label htmlFor="acc-company" className="block text-xs font-semibold text-slate-700 mb-1">
                  บริษัท / องค์กร
                </label>
                <input
                  id="acc-company"
                  type="text"
                  maxLength={120}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="ระบุชื่อองค์กร (ถ้ามี)"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label htmlFor="acc-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  เบอร์โทรศัพท์ติดต่อ
                </label>
                <input
                  id="acc-phone"
                  type="tel"
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08X-XXX-XXXX"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                />
              </div>

              {profileFeedback && (
                <p
                  className={`text-xs px-3 py-2 rounded-lg border ${
                    profileFeedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {profileFeedback.text}
                </p>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full py-2.5 px-4 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? 'กำลังบันทึก...' : 'บันทึกข้อมูลส่วนตัว'}
              </button>
            </form>
          </section>

          {/* Customer Order History */}
          <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ประวัติคำขอจดทะเบียนโดเมน ({orders.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ข้อมูลถูกจัดเก็บถาวรใน Cloud Firestore สำหรับบัญชีของคุณเท่านั้น
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadOrders()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                รีเฟรช
              </button>
            </div>

            {ordersLoading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((r) => (
                  <div key={r} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : ordersError ? (
              <div className="p-8 text-center space-y-3">
                <ShieldAlert className="w-8 h-8 text-red-600 mx-auto" />
                <p className="text-sm text-red-700">{ordersError}</p>
                <button
                  type="button"
                  onClick={() => void loadOrders()}
                  className="px-4 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  ลองใหม่อีกครั้ง
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <Search className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-base font-semibold text-slate-800">ยังไม่มีประวัติคำขอจดโดเมน</p>
                <p className="text-sm text-slate-500">
                  เริ่มต้นค้นหาชื่อโดเมนที่ต้องการและส่งคำขอในโหมด Sandbox ได้ทันที
                </p>
                <Link
                  to="/domains"
                  className="inline-block mt-2 px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg"
                >
                  ค้นหาโดเมนเลย
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {orders.map((order) => (
                  <div key={order.id} className="p-5 sm:p-6 space-y-3 hover:bg-slate-50/60 transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-base font-bold text-slate-900">
                          {order.domainName}
                        </span>
                        <span className="text-xs font-mono text-slate-500">
                          {order.orderCode}
                        </span>
                      </div>
                      <div>{renderOrderStatus(order.status)}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>ระยะเวลา: {order.years} ปี</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-800">
                        ประมาณการ ฿{order.quotedPriceThb.toLocaleString('th-TH')} (Sandbox)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">ส่งเมื่อ {formatThaiDateTime(order.createdAt)}</span>
                    </div>

                    {order.addons.length > 0 && (
                      <p className="text-xs text-slate-600">
                        บริการเสริม: {order.addons.join(' · ')}
                      </p>
                    )}

                    {order.adminNote && (
                      <p className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700">
                        หมายเหตุจากผู้ดูแลระบบ: {order.adminNote}
                      </p>
                    )}

                    {order.status === 'pending' && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setCancelTarget(order)}
                          className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors cursor-pointer"
                        >
                          ยกเลิกคำขอนี้
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="ยืนยันการยกเลิกคำขอจดโดเมน"
        description={`คุณต้องการยกเลิกคำขอ ${cancelTarget?.orderCode || ''} สำหรับโดเมน ${cancelTarget?.domainName || ''} ใช่หรือไม่?`}
        confirmLabel="ยืนยันยกเลิกคำขอ"
        tone="danger"
        busy={cancelling}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
