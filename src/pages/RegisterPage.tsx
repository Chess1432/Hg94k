import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { firebaseUser, registerWithEmail, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/account';

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (firebaseUser) {
    return <Navigate to={redirectTarget.startsWith('/') ? redirectTarget : '/account'} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!displayName.trim() || !email.trim()) {
      setErrorMsg('กรุณากรอกชื่อ-นามสกุลและอีเมลให้ครบถ้วน');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmail({
        email,
        password,
        displayName,
        company,
        phone,
      });
      navigate(redirectTarget.startsWith('/') ? redirectTarget : '/account', { replace: true });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/email-already-in-use') {
        setErrorMsg('อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบหรือใช้อีเมลอื่น');
      } else if (code === 'auth/invalid-email') {
        setErrorMsg('รูปแบบอีเมลไม่ถูกต้อง');
      } else if (code === 'auth/weak-password') {
        setErrorMsg('รหัสผ่านคาดเดาง่ายเกินไป กรุณาใช้ตัวอักษรและตัวเลขอย่างน้อย 6 ตัว');
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'ยังไม่ได้เปิดใช้งานการสมัครสมาชิกด้วย Email/Password ใน Firebase Console (Authentication -> Sign-in method) คุณสามารถสมัครด้วย Google ด้านล่างได้ทันที'
        );
      } else {
        setErrorMsg('ไม่สามารถสมัครสมาชิกได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[75vh] bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-7 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-900">สมัครสมาชิก HG94K</h1>
          <p className="text-sm text-slate-600">
            สร้างบัญชีลูกค้าเพื่อส่งคำขอจดทะเบียนโดเมนและติดตามสถานะในระบบ Sandbox
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="reg-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
                ชื่อ-นามสกุล หรือชื่อผู้ติดต่อ
              </label>
              <input
                id="reg-name"
                type="text"
                required
                maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="สมชาย ใจดี"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="reg-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
                อีเมลสำหรับเข้าสู่ระบบ
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="reg-company" className="block text-sm font-semibold text-slate-700 mb-1.5">
                บริษัท / องค์กร (ไม่บังคับ)
              </label>
              <input
                id="reg-company"
                type="text"
                maxLength={120}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="บริษัท ตัวอย่าง จำกัด"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-sm font-semibold text-slate-700 mb-1.5">
                เบอร์โทรศัพท์ (ไม่บังคับ)
              </label>
              <input
                id="reg-phone"
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08X-XXX-XXXX"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="reg-pass" className="block text-sm font-semibold text-slate-700 mb-1.5">
                รหัสผ่าน (อย่างน้อย 6 ตัว)
              </label>
              <input
                id="reg-pass"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="reg-pass-confirm" className="block text-sm font-semibold text-slate-700 mb-1.5">
                ยืนยันรหัสผ่าน
              </label>
              <input
                id="reg-pass-confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            {submitting ? 'กำลังสร้างบัญชี...' : 'สมัครสมาชิก'}
          </button>
        </form>

        <div className="relative flex items-center">
          <div className="flex-grow border-t border-slate-200" />
          <span className="px-3 text-xs text-slate-400">หรือ</span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={() => void loginWithGoogle()}
          className="w-full py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
        >
          สมัคร / เข้าสู่ระบบด้วย Google
        </button>

        <p className="text-center text-sm text-slate-600">
          มีบัญชีอยู่แล้ว?{' '}
          <Link to="/login" className="font-semibold text-blue-800 hover:text-blue-900">
            เข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </div>
  );
}
