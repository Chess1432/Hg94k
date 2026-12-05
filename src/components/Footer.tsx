import { Link } from 'react-router-dom';
import { BrandMark } from './BrandMark';

export function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-slate-800">
          <div className="md:col-span-2 space-y-4">
            <Link to="/" className="inline-block">
              <BrandMark light />
            </Link>
            <p className="text-base font-medium text-white">
              มากกว่าโดเมน คืออนาคตของธุรกิจคุณ
            </p>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              HG94K Domain &amp; Web Services ให้บริการค้นหาและส่งคำขอจดทะเบียนโดเมน
              ระบบจัดการ DNS ความเร็วสูง การปกป้องความเป็นส่วนตัว WHOIS และบริการติดตั้งเว็บไซต์องค์กร
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-white">บริการและราคา</h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/domains" className="hover:text-white transition-colors">
                  ค้นหาและส่งคำขอโดเมน
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-white transition-colors">
                  Domain &amp; Web Services
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-white transition-colors">
                  ตารางราคาโดเมน (Sandbox)
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-white">บัญชีและการจัดการ</h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  เข้าสู่ระบบ
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  สมัครสมาชิกใหม่
                </Link>
              </li>
              <li>
                <Link to="/account" className="hover:text-white transition-colors">
                  บัญชีลูกค้าและประวัติคำขอ
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-white transition-colors">
                  ระบบหลังบ้านผู้ดูแลระบบ
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} HG94K Domain &amp; Web Services. สงวนลิขสิทธิ์
          </p>
          <p>
            โหมด Sandbox: การค้นหาโดเมนและการส่งคำขอในเวอร์ชันเริ่มต้นเป็นการจำลองเพื่อการทดสอบระบบ
          </p>
        </div>
      </div>
    </footer>
  );
}
