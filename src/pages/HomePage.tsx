import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Globe, Search, Server, ShieldCheck, LayoutGrid } from 'lucide-react';
import { DEFAULT_TLD_CATALOG } from '../domain/domainLogic';
import type { DomainOffering } from '../domain/types';
import { fetchDomainCatalog } from '../services/firestoreService';
import { SandboxBanner } from '../components/SandboxBanner';

const SERVICE_CARDS = [
  {
    index: '01.',
    title: 'Domain Registration',
    thaiTitle: 'จดทะเบียนโดเมนองค์กร',
    description:
      'ส่งคำขอจดโดเมนมาตรฐานสากล (.com, .net, .org, .info) และโดเมนธุรกิจไทย (.co.th) พร้อมบันทึกประวัติคำขอตรวจสอบสถานะได้ตลอด 24 ชั่วโมง',
    icon: Globe,
  },
  {
    index: '02.',
    title: 'DNS Management',
    thaiTitle: 'จัดการระเบียน DNS ความเร็วสูง',
    description:
      'รองรับการตั้งค่า A, AAAA, CNAME, MX และ TXT Record อย่างเป็นระบบ เพื่อเชื่อมต่อไปยังเซิร์ฟเวอร์อีเมลและโฮสติ้งองค์กรได้อย่างแม่นยำ',
    icon: Server,
  },
  {
    index: '03.',
    title: 'Domain Privacy',
    thaiTitle: 'ปกป้องข้อมูลผู้ถือครอง WHOIS',
    description:
      'ซ่อนข้อมูลอีเมล หมายเลขโทรศัพท์ และที่อยู่ของผู้จดทะเบียนจากการสืบค้นสาธารณะ ลดความเสี่ยงด้านสแปมและฟิชชิ่ง',
    icon: ShieldCheck,
  },
  {
    index: '04.',
    title: 'Website Setup',
    thaiTitle: 'วางโครงสร้างเว็บไซต์ธุรกิจ',
    description:
      'ติดตั้งเว็บไซต์บริษัท Landing Page พร้อม SSL Certificate และ SEO พื้นฐาน ให้แบรนด์ของคุณออนไลน์พร้อมใช้งานทันทีหลังโดเมนพร้อม',
    icon: LayoutGrid,
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'ค้นหาชื่อโดเมนที่ต้องการ',
    detail: 'พิมพ์ชื่อแบรนด์หรือองค์กรเพื่อตรวจสอบสถานะในโหมด Sandbox พร้อมเปรียบเทียบราคาแต่ละ TLD',
  },
  {
    step: '02',
    title: 'ส่งคำขอจดทะเบียนและบริการเสริม',
    detail: 'เลือกระยะเวลา 1–5 ปี และบริการเสริม เช่น DNS Management, Domain Privacy หรือ Website Setup',
  },
  {
    step: '03',
    title: 'ตรวจสอบคำขอโดยทีมงาน HG94K',
    detail: 'ผู้ดูแลระบบตรวจสอบความถูกต้องของชื่อโดเมนและข้อมูลลูกค้า พร้อมบันทึก Log ทุกขั้นตอน',
  },
  {
    step: '04',
    title: 'พร้อมเชื่อมต่อระบบ DNS และเว็บไซต์',
    detail: 'เมื่ออนุมัติคำขอแล้ว ลูกค้าสามารถติดตามสถานะในบัญชีส่วนตัวและเตรียมเชื่อมต่อ Registrar จริงได้ทันที',
  },
];

const FAQ_ITEMS = [
  {
    q: 'ระบบค้นหาโดเมนในหน้านี้เป็นการตรวจสอบกับ Registrar จริงหรือไม่?',
    a: 'ในเวอร์ชันเริ่มต้น (Sandbox) ระบบใช้ข้อมูลจำลองภายในเพื่อสาธิตขั้นตอนการค้นหา คำนวณราคา และส่งคำขอ ยังไม่ได้เชื่อมต่อไปยัง Cloudflare หรือ Registrar แบบ Real-time และยังไม่มีการเรียกเก็บเงินจริง',
  },
  {
    q: 'หากต้องการจดทะเบียน .co.th ต้องเตรียมข้อมูลอะไรบ้าง?',
    a: 'โดยทั่วไปการจดทะเบียนโดเมน .co.th ในประเทศไทยต้องใช้เอกสารรับรองนิติบุคคลหรือทะเบียนเครื่องหมายการค้าที่ตรงกับชื่อโดเมน ในโหมด Sandbox สามารถส่งคำขอเพื่อประเมินราคาเบื้องต้นและรอเจ้าหน้าที่ติดต่อขอเอกสารได้',
  },
  {
    q: 'สามารถติดตามประวัติคำขอจดโดเมนของตนเองได้ที่ไหน?',
    a: 'หลังจากสมัครสมาชิกและเข้าสู่ระบบแล้ว คุณสามารถเข้าหน้า "บัญชีลูกค้า" (/account) เพื่อดูสถานะคำขอทั้งหมด ยกเลิกคำขอที่ยังรอตรวจสอบ และแก้ไขข้อมูลติดต่อของคุณได้',
  },
  {
    q: 'HG94K รองรับการเชื่อมต่อ Registrar API และ Payment Gateway ในอนาคตอย่างไร?',
    a: 'สถาปัตยกรรมหลังบ้านแยกส่วน RegistrarAdapter ออกจากหน้าเว็บชัดเจน ทำให้สามารถสลับจาก SandboxRegistrarAdapter ไปยัง API ของ Cloudflare Registrar หรือผู้ให้บริการ EPP ได้ทันทีโดยไม่ต้องปรับโครงสร้างหน้าเว็บ',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState('');
  const [selectedTld, setSelectedTld] = useState('.com');
  const [catalog, setCatalog] = useState<DomainOffering[]>(
    DEFAULT_TLD_CATALOG.map((item) => ({ ...item }))
  );
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchDomainCatalog().then((items) => {
      if (active && items.length > 0) {
        setCatalog(items.filter((i) => i.active));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (selectedTld) params.set('tld', selectedTld);
    navigate(`/domains?${params.toString()}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <p className="text-sm font-semibold text-blue-800 tracking-wide">
                HG94K Domain &amp; Web Services · โครงสร้างพื้นฐานดิจิทัลสำหรับองค์กร
              </p>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
                มากกว่าโดเมน คืออนาคตของธุรกิจคุณ
              </h1>
              <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
                ค้นหาชื่อโดเมนที่สะท้อนตัวตนองค์กร ส่งคำขอจดทะเบียน จัดการ DNS และวางระบบเว็บไซต์ธุรกิจในมาตรฐานเดียวที่เชื่อถือได้
              </p>

              {/* Domain Search Form */}
              <form
                onSubmit={handleHeroSearch}
                aria-label="ค้นหาชื่อโดเมน"
                className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row gap-3"
              >
                <div className="flex-1 flex items-center gap-2.5 bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 focus-within:border-blue-700 focus-within:ring-2 focus-within:ring-blue-700/15">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <label htmlFor="hero-domain-query" className="sr-only">
                    กรอกชื่อโดเมนที่ต้องการค้นหา
                  </label>
                  <input
                    id="hero-domain-query"
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="กรอกชื่อโดเมน เช่น techbangkok หรือ siamcloud"
                    className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="hero-tld-select" className="sr-only">
                    เลือกนามสกุลโดเมน
                  </label>
                  <select
                    id="hero-tld-select"
                    value={selectedTld}
                    onChange={(e) => setSelectedTld(e.target.value)}
                    className="h-11 px-3 bg-white border border-slate-200 rounded-lg text-sm font-mono font-medium text-slate-800 focus:outline-none focus:border-blue-700"
                  >
                    {catalog.map((item) => (
                      <option key={item.id} value={item.tld}>
                        {item.tld}
                      </option>
                    ))}
                  </select>

                  <button
                    type="submit"
                    className="h-11 px-6 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    ค้นหาโดเมน
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </form>

              <SandboxBanner compact />
            </div>

            <div className="lg:col-span-5">
              <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                {!heroImgFailed ? (
                  <img
                    src={`${import.meta.env.BASE_URL}src/assets/images/hero_cloud_infrastructure_1796294854731.jpg`}
                    alt="ศูนย์ปฏิบัติการโครงสร้างพื้นฐานและเทคโนโลยีองค์กร HG94K"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-blue-900 via-blue-800 to-slate-900 flex flex-col items-center justify-center p-8 text-white text-center">
                    <Globe className="w-12 h-12 text-blue-200 mb-3" />
                    <p className="text-lg font-bold">HG94K Enterprise Infrastructure</p>
                    <p className="text-sm text-blue-100 mt-1">Domain &amp; Web Services</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Starting Prices Strip */}
          <div className="mt-10 pt-8 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-bold text-slate-900">
                ราคาเริ่มต้นต่อปี (ราคาตัวอย่างในโหมด Sandbox)
              </h2>
              <Link
                to="/pricing"
                className="text-sm font-semibold text-blue-800 hover:text-blue-900 inline-flex items-center gap-1"
              >
                ดูตารางราคาทั้งหมด
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {catalog.slice(0, 5).map((item) => (
                <Link
                  key={item.id}
                  to={`/domains?tld=${encodeURIComponent(item.tld)}`}
                  className="bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-300 rounded-xl p-4 transition-colors flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-base font-bold text-blue-900">{item.tld}</span>
                    <span className="text-xs text-slate-500 truncate">{item.category}</span>
                  </div>
                  <div className="mt-3">
                    <span className="font-mono tabular-nums text-lg font-bold text-slate-900">
                      ฿{item.registerPriceThb.toLocaleString('th-TH')}
                    </span>
                    <span className="text-xs text-slate-500 ml-1">/ ปี (Sandbox)</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Services Section */}
      <section className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="space-y-2 max-w-2xl">
              <p className="text-sm font-semibold text-blue-800">บริการหลักของ HG94K</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                ครบวงจรตั้งแต่ชื่อโดเมนจนถึงระบบเว็บไซต์พร้อมใช้งาน
              </h2>
            </div>
            <Link
              to="/services"
              className="inline-flex items-center gap-2 text-sm font-semibold text-blue-800 hover:text-blue-900 whitespace-nowrap shrink-0"
            >
              รายละเอียดบริการทั้งหมด
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {SERVICE_CARDS.map((service) => {
              const Icon = service.icon;
              return (
                <div
                  key={service.title}
                  className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-mono font-semibold text-blue-800">
                        {service.index} {service.title}
                      </span>
                      <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-800 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">{service.thaiTitle}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{service.description}</p>
                  </div>
                  <div>
                    <Link
                      to="/services"
                      className="text-sm font-semibold text-blue-800 hover:text-blue-900 inline-flex items-center gap-1"
                    >
                      ดูรายละเอียดบริการ
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Visual Showcase Strip */}
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch">
              <div className="sm:col-span-5 bg-slate-100 min-h-[180px]">
                <img
                  src={`${import.meta.env.BASE_URL}src/assets/images/service_dns_network_1796294854142.jpg`}
                  alt="ภาพจำลองระบบเครือข่าย DNS และการเชื่อมต่อเซิร์ฟเวอร์"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-center space-y-2">
                <p className="text-xs font-semibold text-blue-800">DNS &amp; Routing Architecture</p>
                <h3 className="text-base font-bold text-slate-900">โครงสร้างจัดการ DNS ที่ออกแบบเพื่อความเสถียร</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  รองรับการเปลี่ยน Nameserver และจัดการ Record สำคัญขององค์กรได้อย่างเป็นระบบ
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch">
              <div className="sm:col-span-5 bg-slate-100 min-h-[180px]">
                <img
                  src={`${import.meta.env.BASE_URL}src/assets/images/service_web_architecture_1796294854346.jpg`}
                  alt="สภาพแวดล้อมการทำงานของทีมวิศวกรรมเว็บไซต์ HG94K"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-center space-y-2">
                <p className="text-xs font-semibold text-blue-800">Website Setup</p>
                <h3 className="text-base font-bold text-slate-900">พร้อมขยายสู่เว็บไซต์องค์กรและระบบคลาวด์</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  เชื่อมต่อโดเมนเข้ากับเว็บไซต์มาตรฐานเบราว์เซอร์ที่รองรับทั้ง Desktop, Tablet และ Mobile
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Process Section */}
      <section className="py-16 lg:py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10 space-y-2">
            <p className="text-sm font-semibold text-blue-800">ขั้นตอนการใช้บริการ</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              เริ่มต้นส่งคำขอจดโดเมนได้ใน 4 ขั้นตอนที่โปร่งใส
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="border border-slate-200 rounded-xl p-6 bg-slate-50/50 space-y-3">
                <span className="inline-block font-mono tabular-nums text-sm font-bold text-blue-800">
                  ขั้นตอน {item.step}
                </span>
                <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 lg:py-20 bg-slate-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-2 mb-10">
            <p className="text-sm font-semibold text-blue-800">คำถามที่พบบ่อย</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              ข้อสงสัยเกี่ยวกับการใช้งาน HG94K Sandbox
            </h2>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {FAQ_ITEMS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-slate-900">{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">{faq.a}</div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-10 bg-blue-900 text-white rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold">พร้อมตรวจสอบชื่อโดเมนสำหรับธุรกิจของคุณแล้วหรือยัง?</h3>
              <p className="text-sm text-blue-100">
                ทดลองค้นหาโดเมนที่ต้องการและบันทึกคำขอในโหมด Sandbox ได้ทันที
              </p>
            </div>
            <Link
              to="/domains"
              className="px-5 py-2.5 bg-white text-blue-900 font-semibold text-sm rounded-lg hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
            >
              เริ่มค้นหาโดเมน
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
