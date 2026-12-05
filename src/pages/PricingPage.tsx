import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Minus } from 'lucide-react';
import { DEFAULT_TLD_CATALOG, SERVICE_ADDON_PRICING } from '../domain/domainLogic';
import type { DomainOffering } from '../domain/types';
import { fetchDomainCatalog } from '../services/firestoreService';
import { SandboxBanner } from '../components/SandboxBanner';

export function PricingPage() {
  const [catalog, setCatalog] = useState<DomainOffering[]>(
    DEFAULT_TLD_CATALOG.map((item) => ({ ...item }))
  );
  const [loading, setLoading] = useState(true);
  const [showInactive, setShowInactive] = useState(false);

  useEffect(() => {
    let active = true;
    fetchDomainCatalog()
      .then((items) => {
        if (active && items.length > 0) {
          setCatalog(items);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleRows = showInactive ? catalog : catalog.filter((item) => item.active);

  return (
    <div className="py-10 lg:py-16 bg-slate-50 min-h-[75vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="space-y-3">
          <p className="text-sm font-semibold text-blue-800">อัตราค่าบริการ (Sandbox / ราคาตัวอย่าง)</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            ตารางราคาโดเมนและบริการเสริม
          </h1>
          <p className="text-base text-slate-600 max-w-2xl">
            ราคาทั้งหมดด้านล่างเป็นราคา Sandbox / ราคาตัวอย่างสำหรับการทดสอบระบบและประเมินงบประมาณเบื้องต้น
            จนกว่าจะเชื่อมต่อผู้ให้บริการจดทะเบียนโดเมนและระบบชำระเงินจริง
          </p>
        </div>

        <SandboxBanner />

        {/* TLD Pricing Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">ราคาโดเมนแยกตามนามสกุล (TLD)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                สกุลเงินบาท (THB) · ระบุชัดเจนว่าเป็นราคา Sandbox / ตัวอย่าง
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowInactive((prev) => !prev)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors self-start sm:self-auto cursor-pointer"
            >
              {showInactive ? 'แสดงเฉพาะรายการที่เปิดให้บริการ' : 'แสดงรายการทั้งหมด'}
            </button>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-6">นามสกุล (TLD)</th>
                    <th className="py-3.5 px-4">หมวดหมู่</th>
                    <th className="py-3.5 px-4 text-right">จดทะเบียน / ปี (Sandbox)</th>
                    <th className="py-3.5 px-4 text-right">ต่ออายุ / ปี (Sandbox)</th>
                    <th className="py-3.5 px-4 text-center">WHOIS Privacy</th>
                    <th className="py-3.5 px-4 text-center">สถานะ</th>
                    <th className="py-3.5 px-6 text-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {visibleRows.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-6">
                        <span className="font-mono font-bold text-base text-blue-900">{item.tld}</span>
                        <p className="text-xs text-slate-500 mt-0.5 max-w-xs">{item.description}</p>
                      </td>
                      <td className="py-4 px-4 text-slate-700 whitespace-nowrap">{item.category}</td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        ฿{item.registerPriceThb.toLocaleString('th-TH')}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        ฿{item.renewPriceThb.toLocaleString('th-TH')}
                      </td>
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        {item.privacyIncluded ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                            รวมในแพ็กเกจ
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500 whitespace-nowrap">
                            <Minus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            ตัวเลือกเสริม
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            item.active ? 'text-blue-800' : 'text-slate-400'
                          }`}
                        >
                          {item.active ? 'เปิดให้ส่งคำขอ' : 'ปิดใช้งานชั่วคราว'}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        {item.active ? (
                          <Link
                            to={`/domains?tld=${encodeURIComponent(item.tld)}`}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-800 hover:text-blue-900"
                          >
                            ตรวจสอบชื่อ
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-400">งดรับคำขอ</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Service Addons Pricing */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">บริการเสริมด้าน DNS และเว็บไซต์ (ราคาตัวอย่าง Sandbox)</h2>
            <p className="text-xs text-slate-500 mt-1">
              สามารถเลือกแนบไปพร้อมกับคำขอจดโดเมนในหน้าค้นหาโดเมนได้
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Object.entries(SERVICE_ADDON_PRICING).map(([key, info]) => (
              <div key={key} className="border border-slate-200 rounded-xl p-5 bg-slate-50/50 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">{info.label}</h3>
                <p className="font-mono tabular-nums text-xl font-extrabold text-blue-900">
                  {info.priceThb === 0
                    ? '฿0 (รวมกับโดเมน)'
                    : `฿${info.priceThb.toLocaleString('th-TH')}${info.perYear ? ' / ปี' : ' (ครั้งเดียว)'}`}
                </p>
                <p className="text-xs text-slate-500">ราคาประมาณการในโหมด Sandbox</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
