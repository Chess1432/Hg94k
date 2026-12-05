import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Search, XCircle, Send, ArrowRight } from 'lucide-react';
import {
  DEFAULT_TLD_CATALOG,
  SERVICE_ADDON_PRICING,
  calculateOrderQuote,
  isValidDomainLabel,
  normalizeDomainQuery,
} from '../domain/domainLogic';
import type { DomainCheckResult, DomainOffering } from '../domain/types';
import { registrarAdapter } from '../services/registrarAdapter';
import { fetchDomainCatalog, submitDomainOrder } from '../services/firestoreService';
import { useAuth } from '../context/AuthContext';
import { SandboxBanner } from '../components/SandboxBanner';

export function DomainsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { firebaseUser, profile } = useAuth();

  const initialQuery = searchParams.get('q') || '';
  const initialTld = searchParams.get('tld') || '';

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [catalog, setCatalog] = useState<DomainOffering[]>(
    DEFAULT_TLD_CATALOG.map((item) => ({ ...item }))
  );
  const [selectedTlds, setSelectedTlds] = useState<string[]>(
    initialTld ? [initialTld] : []
  );
  const [results, setResults] = useState<DomainCheckResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  // Order request drawer/modal state
  const [selectedDomain, setSelectedDomain] = useState<DomainCheckResult | null>(null);
  const [years, setYears] = useState(1);
  const [addons, setAddons] = useState<string[]>(['DNS Management']);
  const [customerNote, setCustomerNote] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [submittedOrderCode, setSubmittedOrderCode] = useState<string | null>(null);

  useEffect(() => {
    fetchDomainCatalog().then((items) => {
      if (items.length > 0) {
        setCatalog(items);
      }
    });
  }, []);

  const activeCatalog = useMemo(() => catalog.filter((item) => item.active), [catalog]);

  const runSearch = useCallback(
    async (rawQuery: string, tldFilter: string[], currentCatalog: DomainOffering[]) => {
      const { label } = normalizeDomainQuery(rawQuery);
      if (!rawQuery.trim()) {
        setResults([]);
        setHasSearched(false);
        setSearchError('');
        return;
      }

      if (!label || !isValidDomainLabel(label)) {
        setSearchError(
          'กรุณากรอกชื่อโดเมนภาษาอังกฤษ (a-z, 0-9 หรือขีดกลาง -) ความยาว 2–63 ตัวอักษร'
        );
        setResults([]);
        setHasSearched(true);
        return;
      }

      setSearching(true);
      setSearchError('');
      setHasSearched(true);

      try {
        // Call backend /api/domains/check to validate + rate-limit, merged with live Firestore catalog prices
        const resp = await fetch('/api/domains/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: rawQuery,
            tlds: tldFilter.length > 0 ? tldFilter : undefined,
          }),
        });

        const adapterResp = await registrarAdapter.checkAvailability({
          query: rawQuery,
          tlds: tldFilter.length > 0 ? tldFilter : undefined,
          catalog: currentCatalog,
        });

        if (!resp.ok && resp.status === 429) {
          setSearchError('คำขอมากเกินไป กรุณารอสักครู่แล้วลองค้นหาใหม่อีกครั้ง');
          setResults([]);
          return;
        }

        setResults(adapterResp.results);
      } catch {
        setSearchError('เกิดข้อผิดพลาดขณะตรวจสอบชื่อโดเมน กรุณาลองใหม่อีกครั้ง');
      } finally {
        setSearching(false);
      }
    },
    []
  );

  useEffect(() => {
    if (initialQuery) {
      void runSearch(initialQuery, selectedTlds, activeCatalog);
    }
  }, [initialQuery, activeCatalog, runSearch, selectedTlds]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (queryInput.trim()) params.set('q', queryInput.trim());
    if (selectedTlds.length === 1) params.set('tld', selectedTlds[0]);
    setSearchParams(params);
    void runSearch(queryInput, selectedTlds, activeCatalog);
  };

  const toggleTld = (tld: string) => {
    const next = selectedTlds.includes(tld)
      ? selectedTlds.filter((item) => item !== tld)
      : [...selectedTlds, tld];
    setSelectedTlds(next);
    if (queryInput.trim()) {
      void runSearch(queryInput, next, activeCatalog);
    }
  };

  const clearTldFilter = () => {
    setSelectedTlds([]);
    if (queryInput.trim()) {
      void runSearch(queryInput, [], activeCatalog);
    }
  };

  const toggleAddon = (addonKey: string) => {
    setAddons((prev) =>
      prev.includes(addonKey) ? prev.filter((a) => a !== addonKey) : [...prev, addonKey]
    );
  };

  const computedQuote = useMemo(() => {
    if (!selectedDomain) return 0;
    return calculateOrderQuote(
      selectedDomain.registerPriceThb,
      years,
      addons,
      selectedDomain.privacyIncluded
    );
  }, [selectedDomain, years, addons]);

  const handleOpenOrder = (item: DomainCheckResult) => {
    setSelectedDomain(item);
    setYears(1);
    setAddons(['DNS Management']);
    setCustomerNote('');
    setOrderError('');
    setSubmittedOrderCode(null);
  };

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDomain || !firebaseUser) return;

    setSubmittingOrder(true);
    setOrderError('');
    try {
      const idToken = await firebaseUser.getIdToken();
      const validateResp = await fetch('/api/orders/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          domainName: selectedDomain.domainName,
          tldId: selectedDomain.tldId,
          years,
          addons,
          customerNote,
          registerPriceThb: selectedDomain.registerPriceThb,
          privacyIncluded: selectedDomain.privacyIncluded,
        }),
      });

      const validateJson = (await validateResp.json()) as {
        ok?: boolean;
        message?: string;
        validated?: {
          domainName: string;
          tldId: string;
          tld: string;
          years: number;
          addons: string[];
          customerNote: string;
          quotedPriceThb: number;
        };
      };

      if (!validateResp.ok || !validateJson.ok || !validateJson.validated) {
        setOrderError(validateJson.message || 'ข้อมูลคำขอไม่ผ่านการตรวจสอบจากเซิร์ฟเวอร์');
        return;
      }

      const created = await submitDomainOrder({
        userId: firebaseUser.uid,
        customerEmail: firebaseUser.email || profile?.email || '',
        customerName: profile?.displayName || firebaseUser.displayName || 'ลูกค้า HG94K',
        domainName: validateJson.validated.domainName,
        tldId: validateJson.validated.tldId,
        tld: validateJson.validated.tld,
        years: validateJson.validated.years,
        quotedPriceThb: validateJson.validated.quotedPriceThb,
        addons: validateJson.validated.addons,
        customerNote: validateJson.validated.customerNote,
      });

      setSubmittedOrderCode(created.orderCode);
    } catch (err) {
      setOrderError(
        err instanceof Error && err.message.includes('Missing or insufficient permissions')
          ? 'สิทธิ์การใช้งานไม่เพียงพอสำหรับส่งคำขอ กรุณาเข้าสู่ระบบใหม่อีกครั้ง'
          : 'ไม่สามารถบันทึกคำขอจดโดเมนได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  return (
    <div className="py-10 lg:py-14 bg-slate-50 min-h-[75vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="space-y-3">
          <p className="text-sm font-semibold text-blue-800">ค้นหาและส่งคำขอจดโดเมน</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            ตรวจสอบชื่อโดเมนที่ใช่สำหรับธุรกิจของคุณ
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
            กรอกชื่อโดเมนที่ต้องการและเลือกนามสกุล (TLD) เช่น .com .net .org .info .co.th เพื่อดูสถานะจำลองและราคาตัวอย่าง
          </p>
        </div>

        <SandboxBanner />

        {/* Search & Filter Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 flex items-center gap-3 border border-slate-200 rounded-lg px-4 py-3 bg-slate-50 focus-within:bg-white focus-within:border-blue-700 focus-within:ring-2 focus-within:ring-blue-700/15">
              <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <label htmlFor="domain-search-input" className="sr-only">
                ชื่อโดเมน
              </label>
              <input
                id="domain-search-input"
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="พิมพ์ชื่อโดเมน เช่น techbangkok หรือ siamcloud.co.th"
                className="w-full text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-6 py-3 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {searching ? 'กำลังตรวจสอบ...' : 'ตรวจสอบโดเมน'}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 mr-1">กรองนามสกุล TLD:</span>
            <button
              type="button"
              onClick={clearTldFilter}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                selectedTlds.length === 0
                  ? 'bg-blue-800 text-white border-blue-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              ทั้งหมด ({activeCatalog.length})
            </button>
            {activeCatalog.map((item) => {
              const active = selectedTlds.includes(item.tld);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleTld(item.tld)}
                  className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-blue-50 text-blue-900 border-blue-700'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {item.tld}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search Error State */}
        {searchError && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-5 py-4 text-sm">
            {searchError}
          </div>
        )}

        {/* Search Results Table */}
        {hasSearched && !searchError && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                ผลการค้นหาในระบบ Sandbox ({results.length} รายการ)
              </h2>
              <span className="text-xs text-slate-500">
                ราคาที่แสดงเป็นราคาตัวอย่างต่อปี (THB)
              </span>
            </div>

            {searching ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-14 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : results.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                ไม่พบรายการ TLD ที่ตรงกับตัวกรองของคุณ
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {results.map((item) => (
                  <div
                    key={item.tldId}
                    className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-lg font-bold text-slate-900">
                          {item.domainName}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            item.available ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {item.available ? (
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                          )}
                          {item.statusLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {item.reason} · {item.privacyIncluded ? 'รวม WHOIS Privacy' : 'ไม่รวม WHOIS Privacy'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-6">
                      <div className="text-left md:text-right">
                        <p className="font-mono tabular-nums text-lg font-bold text-slate-900">
                          ฿{item.registerPriceThb.toLocaleString('th-TH')}
                          <span className="text-xs font-sans font-normal text-slate-500"> / ปี</span>
                        </p>
                        <p className="font-mono tabular-nums text-xs text-slate-500">
                          ต่ออายุ ฿{item.renewPriceThb.toLocaleString('th-TH')}/ปี
                        </p>
                      </div>

                      {item.available ? (
                        <button
                          type="button"
                          onClick={() => handleOpenOrder(item)}
                          className="px-4 py-2.5 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          ส่งคำขอจดโดเมน
                        </button>
                      ) : (
                        <span className="px-4 py-2.5 bg-slate-100 text-slate-500 text-sm font-medium rounded-lg whitespace-nowrap shrink-0">
                          ไม่สามารถส่งคำขอได้
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Initial Guidance before search */}
        {!hasSearched && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
            <p className="text-base font-bold text-slate-900">
              ตัวอย่างการทดสอบค้นหาใน Sandbox
            </p>
            <p className="text-sm text-slate-600 max-w-xl mx-auto">
              ลองค้นหาชื่อธุรกิจทั่วไป เช่น <span className="font-mono text-blue-800">techbangkok</span> เพื่อดูสถานะว่าง หรือคำสงวน เช่น{' '}
              <span className="font-mono text-blue-800">google</span> เพื่อดูสถานะไม่ว่างในระบบจำลอง
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              {['techbangkok', 'siamcloud', 'google'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setQueryInput(sample);
                    void runSearch(sample, selectedTlds, activeCatalog);
                  }}
                  className="px-3.5 py-2 text-xs font-mono font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200 transition-colors cursor-pointer"
                >
                  ทดสอบ: {sample}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Order Request Modal */}
        {selectedDomain && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`ส่งคำขอจดโดเมน ${selectedDomain.domainName}`}
            className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          >
            <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-semibold text-blue-800">คำขอจดทะเบียนโดเมน (Sandbox)</p>
                  <h3 className="text-xl font-bold font-mono text-slate-900 mt-1">
                    {selectedDomain.domainName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDomain(null)}
                  className="text-sm font-semibold text-slate-500 hover:text-slate-900 px-2 py-1 cursor-pointer"
                >
                  ปิด
                </button>
              </div>

              {submittedOrderCode ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 space-y-2">
                    <p className="text-sm font-bold text-blue-950">
                      บันทึกคำขอในระบบ Sandbox สำเร็จแล้ว
                    </p>
                    <p className="text-sm text-slate-700">
                      รหัสคำขอของคุณคือ{' '}
                      <span className="font-mono font-bold text-blue-900">{submittedOrderCode}</span>{' '}
                      สถานะปัจจุบัน: <strong>รอผู้ดูแลระบบตรวจสอบ</strong>
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed pt-1">
                      หมายเหตุโปร่งใส: คำขอนี้เป็นการบันทึกในฐานข้อมูล Firestore โหมด Sandbox เท่านั้น
                      ยังไม่ใช่การจดทะเบียนโดเมนจริงกับ Registrar และยังไม่มีการเรียกเก็บเงินจริง
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedDomain(null)}
                      className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      ค้นหาชื่ออื่นต่อ
                    </button>
                    <Link
                      to="/account"
                      className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg inline-flex items-center gap-1.5"
                    >
                      ดูประวัติคำขอของฉัน
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : !firebaseUser ? (
                <div className="space-y-4">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    กรุณาเข้าสู่ระบบหรือสมัครสมาชิกก่อนส่งคำขอจดโดเมน เพื่อให้ระบบบันทึกคำขอลงในบัญชีลูกค้าของคุณอย่างปลอดภัย
                  </p>
                  <div className="flex items-center justify-end gap-3">
                    <Link
                      to={`/register?redirect=${encodeURIComponent(`/domains?q=${selectedDomain.domainName}`)}`}
                      className="px-4 py-2 text-sm font-semibold text-blue-900 border border-blue-200 hover:bg-blue-50 rounded-lg"
                    >
                      สมัครสมาชิก
                    </Link>
                    <Link
                      to={`/login?redirect=${encodeURIComponent(`/domains?q=${selectedDomain.domainName}`)}`}
                      className="px-5 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg"
                    >
                      เข้าสู่ระบบเพื่อส่งคำขอ
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitOrder} className="space-y-4">
                  <div>
                    <label htmlFor="order-years" className="block text-sm font-semibold text-slate-700 mb-1.5">
                      ระยะเวลาที่ต้องการขอจดทะเบียน (ปี)
                    </label>
                    <select
                      id="order-years"
                      value={years}
                      onChange={(e) => setYears(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:border-blue-700"
                    >
                      {[1, 2, 3, 4, 5].map((y) => (
                        <option key={y} value={y}>
                          {y} ปี
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-slate-700">บริการเสริมที่ต้องการแจ้งความประสงค์</p>
                    {Object.entries(SERVICE_ADDON_PRICING).map(([key, info]) => {
                      const includedFree = key === 'Domain Privacy' && selectedDomain.privacyIncluded;
                      return (
                        <label
                          key={key}
                          className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5 text-sm text-slate-800">
                            <input
                              type="checkbox"
                              checked={addons.includes(key)}
                              onChange={() => toggleAddon(key)}
                              className="w-4 h-4 text-blue-800 rounded border-slate-300"
                            />
                            {info.label}
                          </span>
                          <span className="font-mono tabular-nums text-xs font-semibold text-slate-600">
                            {includedFree || info.priceThb === 0
                              ? 'รวมในแพ็กเกจ'
                              : `+฿${info.priceThb.toLocaleString('th-TH')}${info.perYear ? '/ปี' : ''}`}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  <div>
                    <label htmlFor="order-note" className="block text-sm font-semibold text-slate-700 mb-1.5">
                      หมายเหตุเพิ่มเติมถึงทีมงาน (ไม่บังคับ)
                    </label>
                    <textarea
                      id="order-note"
                      rows={2}
                      maxLength={400}
                      value={customerNote}
                      onChange={(e) => setCustomerNote(e.target.value)}
                      placeholder="เช่น ต้องการให้ช่วยตั้งค่า DNS หรือเชื่อมโยงเว็บไซต์บริษัท"
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                    />
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-slate-500">ประมาณการราคา Sandbox รวม</p>
                      <p className="text-xs text-slate-500">ยังไม่มีการชำระเงินจริง</p>
                    </div>
                    <p className="font-mono tabular-nums text-xl font-extrabold text-blue-900">
                      ฿{computedQuote.toLocaleString('th-TH')}
                    </p>
                  </div>

                  {orderError && (
                    <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                      {orderError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDomain(null)}
                      className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={submittingOrder}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      {submittingOrder ? 'กำลังส่งคำขอ...' : 'ยืนยันส่งคำขอ (Sandbox)'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
