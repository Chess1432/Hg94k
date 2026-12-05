import { Link } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center space-y-5">
        <p className="font-mono tabular-nums text-4xl font-extrabold text-blue-800">404</p>
        <h1 className="text-2xl font-bold text-slate-900">ไม่พบหน้าเว็บไซต์ที่คุณต้องการ</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          ลิงก์ที่เปิดอาจถูกย้าย หรือพิมพ์ URL ไม่ถูกต้อง กรุณากลับไปยังหน้าแรกหรือหน้าค้นหาโดเมนของ HG94K
        </p>
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            กลับหน้าแรก
          </Link>
          <Link
            to="/domains"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-lg transition-colors"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            ค้นหาโดเมน
          </Link>
        </div>
      </div>
    </div>
  );
}
