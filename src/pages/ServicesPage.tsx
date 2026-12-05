import { Link } from 'react-router-dom';
import { ArrowRight, Check, Globe, LayoutGrid, Server, ShieldCheck, Layers } from 'lucide-react';
import { SandboxBanner } from '../components/SandboxBanner';

const SERVICES = [
  {
    id: 'domain-registration',
    number: '01.',
    name: 'Domain Registration',
    thaiName: 'บริการค้นหาและส่งคำขอจดทะเบียนโดเมน',
    icon: Globe,
    summary:
      'บริหารจัดการชื่อโดเมนสำหรับองค์กรและธุรกิจออนไลน์ รองรับนามสกุลยอดนิยม (.com, .net, .org, .info, .co.th) พร้อมระบบติดตามสถานะคำขอแบบโปร่งใส',
    highlights: [
      'รองรับทั้งโดเมนสากล (.com, .net, .org, .info) และโดเมนนิติบุคคลไทย (.co.th)',
      'ส่งคำขอได้ตั้งแต่ 1 ถึง 5 ปี พร้อมการประมาณการค่าใช้จ่ายล่วงหน้าชัดเจน',
      'บันทึกคำขอและสถานะการอนุมัติแบบถาวรในบัญชีลูกค้า',
      'ออกแบบสถาปัตยกรรมรองรับการเชื่อมต่อ Registrar API จริงในอนาคต',
    ],
  },
  {
    id: 'dns-management',
    number: '02.',
    name: 'DNS Management',
    thaiName: 'บริการจัดการระเบียน DNS มาตรฐานองค์กร',
    icon: Server,
    summary:
      'ควบคุมการชี้เส้นทางโดเมนไปยังเว็บเซิร์ฟเวอร์ อีเมลองค์กร และบริการคลาวด์ด้วยโครงสร้าง DNS ที่มีความเสถียรและตรวจสอบความถูกต้องได้ง่าย',
    highlights: [
      'รองรับระเบียนหลักครบถ้วน: A, AAAA, CNAME, MX, TXT, SPF, DKIM และ SRV',
      'ปรับเปลี่ยน Nameserver และตั้งค่า Subdomain ได้อย่างเป็นระบบ',
      'ลดระยะเวลา Propagation ด้วยโครงสร้าง Anycast DNS (เมื่อเชื่อมต่อระบบจริง)',
      'มีทีมวิศวกรให้คำแนะนำการตั้งค่าสำหรับการเชื่อมต่อ Google Workspace หรือ Microsoft 365',
    ],
  },
  {
    id: 'domain-privacy',
    number: '03.',
    name: 'Domain Privacy',
    thaiName: 'บริการปกป้องความเป็นส่วนตัวข้อมูล WHOIS',
    icon: ShieldCheck,
    summary:
      'ปกปิดข้อมูลส่วนบุคคลของผู้ถือครองโดเมนจากการค้นหา WHOIS สาธารณะ เพื่อลดปัญหาสแปม การดึงข้อมูลติดต่ออัตโนมัติ และความเสี่ยงด้านความปลอดภัย',
    highlights: [
      'แทนที่อีเมลและเบอร์โทรจริงในฐานข้อมูล WHOIS สาธารณะด้วยข้อมูลตัวแทนที่ปลอดภัย',
      'ช่วยป้องกันการโจมตีแบบ Phishing และ Domain Hijacking เบื้องต้น',
      'รวมในแพ็กเกจโดเมนสากลหลัก (.com, .net, .org) ตามเงื่อนไขของ TLD',
      'เปิด-ปิดการแสดงผลข้อมูลได้ตามความต้องการขององค์กรเมื่อเชื่อมต่อ Registrar จริง',
    ],
  },
  {
    id: 'website-setup',
    number: '04.',
    name: 'Website Setup',
    thaiName: 'บริการติดตั้งและวางโครงสร้างเว็บไซต์ธุรกิจ',
    icon: LayoutGrid,
    summary:
      'บริการเตรียมความพร้อมเว็บไซต์องค์กรมาตรฐานเบราว์เซอร์ที่รองรับ Desktop, Tablet และ Mobile อย่างสมบูรณ์ พร้อมตั้งค่าความปลอดภัยและการค้นหาเบื้องต้น',
    highlights: [
      'ออกแบบโครงสร้างเว็บไซต์องค์กรที่เปิดใช้งานผ่าน Chrome, Edge และ Safari ได้ทันที',
      'ติดตั้ง HTTPS / SSL Certificate และตั้งค่า Redirect มาตรฐาน',
      'วางโครงสร้าง SEO พื้นฐาน: Title, Meta Description, Open Graph และ Sitemap',
      'เชื่อมต่อกับโดเมนและระบบ DNS ที่อยู่ภายใต้บัญชี HG94K ของคุณได้อย่างลงตัว',
    ],
  },
];

export function ServicesPage() {
  return (
    <div className="py-10 lg:py-16 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-3xl space-y-4">
          <p className="text-sm font-semibold text-blue-800">HG94K Service Portfolio</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            บริการด้านโดเมนและโครงสร้างเว็บไซต์ครบวงจร
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            HG94K Domain &amp; Web Services มุ่งเน้นความน่าเชื่อถือและความโปร่งใสในทุกขั้นตอน
            ตั้งแต่การเลือกชื่อโดเมน การดูแล DNS การปกป้องข้อมูล WHOIS ไปจนถึงการติดตั้งเว็บไซต์สำหรับธุรกิจ
          </p>
        </div>

        <SandboxBanner />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {SERVICES.map((service) => {
            const Icon = service.icon;
            return (
              <article
                key={service.id}
                className="bg-white border border-slate-200 rounded-xl p-7 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono text-sm font-bold text-blue-800">
                      {service.number} {service.name}
                    </span>
                    <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-800 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">{service.thaiName}</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{service.summary}</p>
                  <ul className="space-y-2.5 pt-2 border-t border-slate-100">
                    {service.highlights.map((point) => (
                      <li key={point} className="flex items-start gap-2.5 text-sm text-slate-700">
                        <Check className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2">
                  <Link
                    to="/domains"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-blue-800 hover:text-blue-900"
                  >
                    ค้นหาโดเมนและเลือกบริการนี้
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        {/* Service Adapter Architecture Explanation */}
        <section className="bg-white border border-slate-200 rounded-xl p-7 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-blue-800">
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span>สถาปัตยกรรม Service Adapter สำหรับการขยายสู่ Production</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900">
              แยกชั้นการเชื่อมต่อ Registrar API และ Payment Gateway อย่างเป็นระบบ
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              ระบบตรวจสอบโดเมนและคำนวณราคาในเว็บไซต์นี้ทำงานผ่านอินเทอร์เฟซกลาง{' '}
              <span className="font-mono text-slate-900">RegistrarAdapter</span> โดยเวอร์ชันเริ่มต้นเชื่อมต่อกับ{' '}
              <span className="font-mono text-slate-900">SandboxRegistrarAdapter</span>{' '}
              เพื่อสาธิตการทำงานอย่างโปร่งใส และสามารถสลับมาใช้งาน Cloudflare Registrar API, EPP Registrar
              หรือระบบชำระเงินจริงได้ทันทีเมื่อได้รับสิทธิ์ API
            </p>
          </div>
          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3 justify-end">
            <Link
              to="/pricing"
              className="px-5 py-3 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg text-center transition-colors"
            >
              ตรวจสอบตารางราคา (Sandbox)
            </Link>
            <Link
              to="/domains"
              className="px-5 py-3 border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-lg text-center transition-colors"
            >
              ทดลองค้นหาโดเมน
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
