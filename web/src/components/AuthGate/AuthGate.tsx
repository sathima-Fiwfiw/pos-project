import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, session, SIGNED_OUT_EVENT } from '../../lib/api';
import { AuthContext, type SessionUser } from '../../lib/auth';
import './AuthGate.css';

const NOT_ADMIN = 'บัญชีนี้ใช้ได้กับแท็บเล็ต POS เท่านั้น กรุณาใช้บัญชีผู้ดูแลระบบ';

/** Shows the back office only to a signed-in admin. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(() => !!session.token());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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
      <form className="card login-card" onSubmit={(event) => void signIn(event)}>
        <h1 className="login-card__title">เข้าสู่ระบบหลังบ้าน</h1>
        <label className="form-field">
          <span className="form-field__label">ชื่อผู้ใช้</span>
          <input className="form-field__input" name="username" autoComplete="username" required />
        </label>
        <label className="form-field">
          <span className="form-field__label">รหัสผ่าน</span>
          <input
            className="form-field__input"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && (
          <p className="login-card__error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn--primary login-card__submit" disabled={busy}>
          {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
        </button>
      </form>
    </main>
  );
}
