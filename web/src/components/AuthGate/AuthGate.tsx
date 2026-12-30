import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, session, SIGNED_OUT_EVENT } from '../../lib/api';
import { AuthContext, type SessionUser } from '../../lib/auth';
import { DollarIcon, EyeIcon, HexagonIcon, PosGridIcon, StoreIcon } from '../Icons';
import './AuthGate.css';

const NOT_ADMIN = 'บัญชีนี้ใช้ได้กับแท็บเล็ต POS เท่านั้น กรุณาใช้บัญชีผู้ดูแลระบบ';

/** Shows the back office only to a signed-in admin. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(() => !!session.token());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const signedOut = () => setUser(null);
    window.addEventListener(SIGNED_OUT_EVENT, signedOut);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, signedOut);
  }, []);

  useEffect(() => {
    if (!session.token()) return;
    api
      .get<SessionUser>('/auth/session')
      .then((current) => {
        if (current.role === 'ADMIN') setUser(current);
        else session.clear();
      })
      .catch(() => setError('เชื่อมต่อระบบไม่สำเร็จ กรุณาเข้าสู่ระบบอีกครั้ง'))
      .finally(() => setChecking(false));
  }, []);

  const signOut = useCallback(() => {
    // Signed out here even if the server cannot be reached.
    void api.post('/auth/logout', {}).catch(() => undefined);
    session.clear();
    setUser(null);
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const result = await api.post<{ token: string; user: SessionUser }>('/auth/login', {
        username: form.get('username'),
        password: form.get('password'),
        client: 'web',
      });
      if (result.user.role !== 'ADMIN') {
        setError(NOT_ADMIN);
        return;
      }
      session.save(result.token);
      setUser(result.user);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  if (checking) return <p className="login-page">กำลังตรวจสอบสิทธิ์…</p>;
  if (user) return <AuthContext.Provider value={{ user, signOut }}>{children}</AuthContext.Provider>;

  return (
    <main className="login-page">
      <div className="card login-card">
        <section className="login-card__showcase">
          <div className="login-card__brand">
            <div className="login-card__logo" aria-hidden="true">
              <PosGridIcon size={24} />
            </div>
            POS Config
          </div>
          <p className="login-card__slogan">ดูแลร้านของคุณ<br />ได้จากที่เดียว</p>
          <ul className="login-card__features">
            <li>
              <StoreIcon size={20} /> ร้านค้า โต๊ะ และเมนู
            </li>
            <li>
              <HexagonIcon size={20} /> สต็อกวัตถุดิบและสูตรอาหาร
            </li>
            <li>
              <DollarIcon size={20} /> ยอดขายและกำไรขั้นต้น
            </li>
          </ul>
        </section>
        <form className="login-card__form" onSubmit={(event) => void signIn(event)}>
          <div className="login-card__header">
            <h1 className="login-card__title">ยินดีต้อนรับ</h1>
            <p className="login-card__hint">เข้าสู่ระบบหลังบ้านด้วยบัญชีผู้ดูแลระบบ</p>
          </div>
          <label className="form-field">
            <span className="form-field__label">ชื่อผู้ใช้</span>
            <input
              className="form-field__input"
              name="username"
              placeholder="กรอกชื่อผู้ใช้"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              required
            />
          </label>
          <div className="form-field">
            <label className="form-field__label" htmlFor="login-password">
              รหัสผ่าน
            </label>
            <div className="login-card__password">
              <input
                id="login-password"
                className="form-field__input"
                name="password"
                placeholder="กรอกรหัสผ่าน"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="login-card__toggle"
                aria-controls="login-password"
                aria-label="แสดงรหัสผ่าน"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((shown) => !shown)}
              >
                <EyeIcon off={showPassword} />
              </button>
            </div>
          </div>
          {error && (
            <p className="login-card__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn--primary login-card__submit" disabled={busy}>
            {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
          </button>
        </form>
      </div>
    </main>
  );
}
