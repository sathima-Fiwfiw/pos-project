import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { BranchItem } from '../../types/account';

type RoleCode = 'ADMIN' | 'BRANCH' | 'KITCHEN';

interface Account {
  id: string;
  name: string;
  username: string;
  isActive: boolean;
  role: { code: RoleCode };
  branch: { name: string } | null;
}

const ROLE_LABEL = { ADMIN: 'Admin', BRANCH: 'สาขา POS', KITCHEN: 'ครัว' };

const message = (error: unknown) => (error instanceof Error ? error.message : 'ทำรายการไม่สำเร็จ');

/** Sign-in accounts: add, switch off, set a new password. */
export function UsersCard({ branches }: { branches: BranchItem[] }) {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [role, setRole] = useState<RoleCode>('BRANCH');
  const [resetting, setResetting] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setAccounts(await api.get<Account[]>('/users'));
    } catch (failure) {
      setError(message(failure));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
      return true;
    } catch (failure) {
      setError(message(failure));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (await run(() => api.post('/users', data))) form.reset();
  }

  async function reset(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    if (await run(() => api.patch(`/users/${id}`, { password }))) setResetting(null);
  }

  return (
    <section className="card list-card" aria-label="บัญชีผู้ใช้">
      <div className="list-card__header">
        <h2 className="list-card__title">บัญชีผู้ใช้ ({accounts.length})</h2>
      </div>

      {error && (
        <p className="users-card__error" role="alert">
          {error}
        </p>
      )}

      <ul className="entity-list" role="list">
        {accounts.map((account) => (
          <li key={account.id} className="entity-row users-card__row">
            <div className="entity-row__info">
              <span className="entity-row__name">{account.name}</span>
              <span className="users-card__meta">
                {account.username} · {ROLE_LABEL[account.role.code]}
                {account.branch ? ` · ${account.branch.name}` : ''}
                {account.isActive ? '' : ' · ปิดใช้งาน'}
              </span>
            </div>
            {resetting === account.id ? (
              <form className="users-card__actions" onSubmit={(event) => void reset(event, account.id)}>
                <input
                  className="form-field__input"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="รหัสใหม่ 8 ตัวขึ้นไป"
                  aria-label={`รหัสผ่านใหม่ของ ${account.username}`}
                  minLength={8}
                  required
                  autoFocus
                />
                <button type="submit" className="btn btn--primary" disabled={busy}>
                  บันทึก
                </button>
                <button type="button" className="btn btn--secondary" onClick={() => setResetting(null)}>
                  ยกเลิก
                </button>
              </form>
            ) : (
              <div className="users-card__actions">
                <button type="button" className="btn btn--secondary" onClick={() => setResetting(account.id)}>
                  เปลี่ยนรหัส
                </button>
                {account.id !== user.id && (
                  <button
                    type="button"
                    className={`btn ${account.isActive ? 'btn--danger' : 'btn--success'}`}
                    disabled={busy}
                    onClick={() =>
                      void run(() => api.patch(`/users/${account.id}`, { isActive: !account.isActive }))
                    }
                  >
                    {account.isActive ? 'ปิดบัญชี' : 'เปิดบัญชี'}
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      <form className="users-card__form" onSubmit={(event) => void add(event)}>
        <h3 className="users-card__form-title">เพิ่มบัญชี</h3>
        <label className="form-field">
          <span className="form-field__label">ชื่อที่แสดง</span>
          <input className="form-field__input" name="name" maxLength={60} required />
        </label>
        <label className="form-field">
          <span className="form-field__label">ชื่อผู้ใช้ (a-z, 0-9)</span>
          <input
            className="form-field__input"
            name="username"
            autoComplete="off"
            pattern="[A-Za-z0-9._\-]{3,32}"
            required
          />
        </label>
        <label className="form-field">
          <span className="form-field__label">รหัสผ่าน (8 ตัวขึ้นไป)</span>
          <input
            className="form-field__input"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>
        <label className="form-field">
          <span className="form-field__label">สิทธิ์</span>
          <select
            className="form-field__input"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value as RoleCode)}
          >
            <option value="BRANCH">สาขา POS (ใช้แท็บเล็ต)</option>
            <option value="KITCHEN">ครัว (จอครัว)</option>
            <option value="ADMIN">Admin (ดูแลระบบ)</option>
          </select>
        </label>
        {role !== 'ADMIN' && (
          <label className="form-field">
            <span className="form-field__label">สาขา</span>
            <select className="form-field__input" name="branchId" required>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="submit" className="btn btn--primary" disabled={busy}>
          เพิ่มบัญชี
        </button>
      </form>
    </section>
  );
}
