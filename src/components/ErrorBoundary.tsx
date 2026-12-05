import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = 'เกิดข้อผิดพลาดที่ไม่คาดคิดในการแสดงผลระบบ';
    if (error.message.includes('Missing or insufficient permissions')) {
      readable = 'บัญชีของคุณไม่มีสิทธิ์เข้าถึงข้อมูลส่วนนี้ หรือสิทธิ์การเข้าถึงถูกจำกัดตามนโยบายความปลอดภัย';
    } else if (error.message.includes('Quota exceeded')) {
      readable = 'โควต้าการใช้งานฐานข้อมูลรายวันเต็มแล้ว กรุณารอรีเซ็ตในวันถัดไปหรือตรวจสอบแพลน Firebase';
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-lg bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 mb-2">ขออภัย ระบบไม่สามารถดำเนินการต่อได้</h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-800 text-white text-sm font-semibold rounded-lg hover:bg-blue-900 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              กลับสู่หน้าแรก
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
