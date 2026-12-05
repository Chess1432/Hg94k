import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function mapFirebaseAuthError(err: unknown): { message: string; isProviderDisabled?: boolean } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง' };
    case 'auth/too-many-requests':
      return { message: 'มีการพยายามเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่' };
    case 'auth/operation-not-allowed':
      return {
        message:
          'ผู้ดูแลระบบยังไม่ได้เปิดใช้งานวิธีเข้าสู่ระบบด้วย Email/Password ใน Firebase Console (Authentication -> Sign-in method) คุณสามารถใช้ปุ่มเข้าสู่ระบบด้วย Google ด้านล่างได้ทันที',
        isProviderDisabled: true,
      };
    case 'auth/popup-closed-by-user':
      return { message: 'ยกเลิกการเข้าสู่ระบบด้วย Google' };
    default:
      return { message: 'ไม่สามารถเข้าสู่ระบบได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง' };
  }
}

export function LoginPage() {
  const { firebaseUser, verifiedRole, loginWithEmail, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [providerDisabledHelp, setProviderDisabledHelp] = useState(false);

  if (firebaseUser) {
    if (redirectTarget.startsWith('/')) {
      return <Navigate to={redirectTarget} replace />;
    }
    return <Navigate to={verifiedRole === 'admin' ? '/admin' : '/account'} replace />;
  }

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setProviderDisabledHelp(false);

    if (!email.trim() || !password) {
      setErrorMsg('กรุณากรอกอีเมลและรหัสผ่าน');
      return;
    }

    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
      if (redirectTarget.startsWith('/')) {
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setErrorMsg(mapped.message);
      setProviderDisabledHelp(Boolean(mapped.isProviderDisabled));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
      if (redirectTarget.startsWith('/')) {
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setErrorMsg(mapped.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[75vh] bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-7 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-900">เข้าสู่ระบบ HG94K</h1>
          <p className="text-sm text-slate-600">
            จัดการคำขอจดโดเมนและตรวจสอบสถานะบริการในบัญชีของคุณ
          </p>
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
              อีเมล
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700">
                รหัสผ่าน
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-blue-800 hover:text-blue-900"
              >
                ลืมรหัสผ่าน?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p>{errorMsg}</p>
                {providerDisabledHelp && (
                  <p className="text-xs text-red-700">
                    สำหรับผู้ดูแล: เปิดได้ที่ Firebase Console &rarr; Authentication &rarr; Sign-in method &rarr; Email/Password
                  </p>
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบด้วยอีเมล'}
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
          onClick={handleGoogleLogin}
          className="w-full py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
        >
          เข้าสู่ระบบด้วย Google
        </button>

        <p className="text-center text-sm text-slate-600">
          ยังไม่มีบัญชีลูกค้า?{' '}
          <Link to="/register" className="font-semibold text-blue-800 hover:text-blue-900">
            สมัครสมาชิกใหม่
          </Link>
        </p>
      </div>
    </div>
  );
}
