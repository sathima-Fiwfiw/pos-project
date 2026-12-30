import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import {
  HIERARCHY_NODES,
  RBAC_PREVIEW_ROWS,
  type BranchItem,
} from '../../types/account';
import { UsersCard } from './UsersCard';
import './AccountBranchPage.css';

interface AccountBranchPageProps {
  focusMode: 'branches' | 'roles';
}

interface AccountOverviewResponse {
  branches: BranchItem[];
  users: unknown[];
}

export function AccountBranchPage({ focusMode }: AccountBranchPageProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    focusMode === 'roles' ? 'permissions' : 'owner'
  );
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [userCount, setUserCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    try {
      const data = await api.get<AccountOverviewResponse>('/account/overview');
      setBranches(data.branches);
      setUserCount(data.users.length);
      setLoadError(null);
    } catch {
      setLoadError(
        `เชื่อมต่อ Backend API (${api.baseUrl}) ไม่สำเร็จ กรุณารัน npm run start:dev ในโฟลเดอร์ backend`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  return (
    <div className="account-page">
      {loadError && (
        <div className="api-error-banner" role="alert">
          <span>{loadError}</span>
          <button type="button" onClick={() => void fetchOverview()}>
            ลองใหม่
          </button>
        </div>
      )}

      {/* Hierarchy Diagram Card */}
      <section
        className="card hierarchy-card"
        aria-label="แผนผังโครงสร้างบัญชีและสิทธิ์"
      >
        <div className="hierarchy-card__header">
          <h2 className="hierarchy-card__title">
            แผนผังโครงสร้างบัญชีและสิทธิ์
          </h2>
        </div>

        <div className="hierarchy-flow">
          {HIERARCHY_NODES.map((node) => {
            const isSelected = node.id === selectedNodeId;
            // Counts come from the API; show a dash until it has answered.
            const counted = !loading && !loadError;
            const subtitle =
              node.id === 'branches'
                ? `${counted ? branches.length : '–'} สาขา`
                : node.id === 'users'
                  ? `${counted ? userCount : '–'} บัญชี`
                  : node.subtitle;
            return (
              <div key={node.id} className="hierarchy-step">
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={[
                    'hierarchy-box',
                    `hierarchy-box--${node.variant}`,
                    isSelected ? 'hierarchy-box--selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <strong className="hierarchy-box__title">{node.title}</strong>
                  <span
                    className="hierarchy-box__subtitle"
                    style={
                      node.subtitleAccent ? { color: node.eyebrowColor } : undefined
                    }
                  >
                    {subtitle}
                  </span>
                </button>

                {node.relationToNext && (
                  <div className="hierarchy-arrow" aria-hidden="true">
                    <span
                      className="hierarchy-arrow__label"
                      style={{ color: node.relationColor }}
                    >
                      {node.relationToNext}
                    </span>
                    <span
                      className={`hierarchy-arrow__line ${
                        node.id === 'role' ? 'hierarchy-arrow__line--dashed' : ''
                      }`}
                    >
                      →
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-Column Split: Branches + Users */}
      <div className="account-split">
        <section className="card list-card" aria-label="สาขาในเครือ">
          <div className="list-card__header">
            <h2 className="list-card__title">
              สาขาในเครือ ({loading || loadError ? '–' : branches.length})
            </h2>
          </div>

          <ul className="entity-list" role="list">
            {branches.map((branch) => (
              <li key={branch.id} className="entity-row">
                <div className="entity-row__info">
                  <span className="entity-row__name">{branch.name}</span>
                </div>
                <span
                  className={`pill ${
                    branch.status === 'active'
                      ? 'pill--status-active'
                      : 'pill--branch-setup'
                  }`}
                >
                  <span className="pill__dot" aria-hidden="true" />
                  <span>{branch.status === 'active' ? 'Active' : 'Setup'}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <UsersCard branches={branches} />
      </div>

      {focusMode === 'roles' && (
        <section className="card rbac-card" aria-label="ตารางตัวอย่างสิทธิ์ RBAC">
          <div className="list-card__header">
            <h2 className="list-card__title">ตารางสิทธิ์ตามบทบาท</h2>
          </div>

          <div className="categories-table-wrap">
            <table className="rbac-table">
              <thead>
                <tr>
                  <th>สิทธิ์การใช้งาน (Permission)</th>
                  <th className="rbac-col">Admin</th>
                  <th className="rbac-col">สาขา POS</th>
                  <th className="rbac-col">ครัว</th>
                </tr>
              </thead>
              <tbody>
                {RBAC_PREVIEW_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td>{row.feature}</td>
                    <td className="rbac-col">
                      <span className={row.admin ? 'perm-yes' : 'perm-no'}>
                        {row.admin ? '✓' : '—'}
                      </span>
                    </td>
                    <td className="rbac-col">
                      <span className={row.branch ? 'perm-yes' : 'perm-no'}>
                        {row.branch ? '✓' : '—'}
                      </span>
                    </td>
                    <td className="rbac-col">
                      <span className={row.kitchen ? 'perm-yes' : 'perm-no'}>
                        {row.kitchen ? '✓' : '—'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
