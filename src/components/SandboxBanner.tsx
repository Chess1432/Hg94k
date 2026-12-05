import { Info } from 'lucide-react';

interface SandboxBannerProps {
  compact?: boolean;
  className?: string;
}

export function SandboxBanner({ compact = false, className = '' }: SandboxBannerProps) {
  return (
    <div
      role="note"
      aria-label="ข้อมูลข้อจำกัดระบบ Sandbox"
      className={`rounded-xl border border-blue-200 bg-blue-50/70 text-slate-800 ${
        compact ? 'px-4 py-3 text-xs' : 'px-5 py-4 text-sm'
      } ${className}`}
    >
      <div className="flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1 leading-relaxed">
          <p className="font-semibold text-blue-950">
            ข้อจำกัดเวอร์ชันเริ่มต้น (Sandbox Mode)
          </p>
          <p className="text-slate-700">
            การค้นหาโดเมนใช้ข้อมูลจำลองภายในระบบ ยังไม่ได้ตรวจสอบความว่างแบบ Real-time กับ Cloudflare หรือ
            Registrar จริง การส่งคำขอเป็นเพียงการบันทึกคำขอเพื่อรอตรวจสอบในระบบ และยังไม่มีการชำระเงินจริงจนกว่าจะเชื่อมต่อ
            Registrar API และ Payment Gateway
          </p>
        </div>
      </div>
    </div>
  );
}
