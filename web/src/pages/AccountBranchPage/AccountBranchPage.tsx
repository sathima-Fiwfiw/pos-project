import { useCallback, useEffect, useState } from 'react';
import { InfoCircleIcon } from '../../components/Icons';
import { api } from '../../lib/api';
import {
  BRANCH_LIST,
  HIERARCHY_NODES,
  RBAC_PREVIEW_ROWS,
  SAMPLE_USERS,
  type BranchItem,
  type SampleUser,
} from '../../types/account';
import './AccountBranchPage.css';

interface AccountBranchPageProps {
  focusMode: 'branches' | 'roles';
}

interface AccountOverviewResponse {
  branches: BranchItem[];
  users: SampleUser[];
}

export function AccountBranchPage({ focusMode }: AccountBranchPageProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    focusMode === 'roles' ? 'permissions' : 'owner'
  );
  const [branches, setBranches] = useState<BranchItem[]>(BRANCH_LIST);
  const [users, setUsers] = useState<SampleUser[]>(SAMPLE_USERS);

  const fetchOverview = useCallback(async () => {
    try {
      const data = await api.get<AccountOverviewResponse>('/account/overview');
      if (data.branches.length > 0) setBranches(data.branches);
      if (data.users.length > 0) setUsers(data.users);
    } catch {
      // Fallback to static overview when offline
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const selectedNode =
    HIERARCHY_NODES.find((n) => n.id === selectedNodeId) ?? HIERARCHY_NODES[0];

  const activeBranches = branches.filter((b) => b.status === 'active').length;
  const setupBranches = branches.length - activeBranches;

  return (
    <div className="account-page">
      {/* Sprint 1 Notice Banner */}
      <div className="notice-banner" role="note">
        <InfoCircleIcon size={16} className="notice-banner__icon" />
        <span>
          ภาพรวมสถาปัตยกรรมสำหรับ Sprint 1 — รายละเอียดสิทธิ์ (RBAC) และ Audit Log
          จะพัฒนาใน Sprint 2
        </span>
      </div>

      {/* Hierarchy Diagram Card */}
      <section
        className="card hierarchy-card"
        aria-label="แผนผังโครงสร้างบัญชีและสิทธิ์"
      >
        <div className="hierarchy-card__header">
          <h2 className="hierarchy-card__title">
            แผนผังโครงสร้างบัญชีและสิทธิ์ (1 Owner → M Branches → M Users → 1 Role → M Permissions)
          </h2>
          <span className="model-pill">Multi-Branch Model</span>
        </div>

        <div className="hierarchy-flow">
          {HIERARCHY_NODES.map((node) => {
            const isSelected = node.id === selectedNodeId;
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
                  <span
                    className="hierarchy-box__eyebrow"
                    style={{ color: node.eyebrowColor }}
                  >
                    {node.eyebrow}
                  </span>
                  <strong className="hierarchy-box__title">{node.title}</strong>
                  <span
                    className="hierarchy-box__subtitle"
                    style={
                      node.subtitleAccent ? { color: node.eyebrowColor } : undefined
                    }
                  >
                    {node.subtitle}
                  </span>
                  <span className="hierarchy-box__caption">{node.caption}</span>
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

        <div className="hierarchy-detail-bar">
          <strong>{selectedNode.title}:</strong> {selectedNode.detail}
        </div>
      </section>

      {/* Bottom 2-Column Split: Branches + Users */}
      <div className="account-split">
        <section className="card list-card" aria-label="สาขาในเครือ">
          <div className="list-card__header">
            <h2 className="list-card__title">
              สาขาในเครือ (Branches — {branches.length})
            </h2>
            <span className="list-card__meta">
              Active {activeBranches} • Setup {setupBranches}
            </span>
          </div>

          <ul className="entity-list" role="list">
            {branches.map((branch) => (
              <li key={branch.id} className="entity-row">
                <div className="entity-row__info">
                  <span className="entity-row__name">{branch.name}</span>
                  <span className="entity-row__sub">
                    {branch.code} • {branch.staffCount} พนักงาน •{' '}
                    {branch.terminalInfo}
                  </span>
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

          <div className="list-card__footer">
            เมนูและราคาซิงก์จากส่วนกลางไปยังทุกสาขาที่เปิดใช้งาน
          </div>
        </section>

        <section className="card list-card" aria-label="พนักงานและบทบาท">
          <div className="list-card__header">
            <h2 className="list-card__title">พนักงาน ({users.length} คน)</h2>
            <span className="sprint-pill">Sprint 2 Detail</span>
          </div>

          <ul className="entity-list" role="list">
            {users.map((user) => (
              <li key={user.id} className="entity-row">
                <div className="user-row-left">
                  <div
                    className="user-avatar"
                    style={{
                      backgroundColor: user.avatarBg,
                      color: user.avatarColor,
                    }}
                    aria-hidden="true"
                  >
                    {user.initials}
                  </div>
                  <div className="entity-row__info">
                    <span className="entity-row__name">{user.name}</span>
                    <span className="entity-row__sub">{user.meta}</span>
                  </div>
                </div>

                <span
                  className="role-pill"
                  style={{
                    backgroundColor: user.roleBg,
                    color: user.roleColor,
                  }}
                >
                  {user.roleLabel}
                </span>
              </li>
            ))}
          </ul>

          <div className="list-card__footer">
            สิทธิ์ย่อย RBAC รายเมนูและ Audit Log จะเปิดให้ตั้งค่าใน Sprint 2
          </div>
        </section>
      </div>

      {focusMode === 'roles' && (
        <section className="card rbac-card" aria-label="ตารางตัวอย่างสิทธิ์ RBAC">
          <div className="list-card__header">
            <h2 className="list-card__title">
              ตัวอย่างตารางสิทธิ์ตามบทบาท (RBAC Matrix Preview)
            </h2>
            <span className="sprint-pill">Read-only · Sprint 2</span>
          </div>

          <div className="categories-table-wrap">
            <table className="rbac-table">
              <thead>
                <tr>
                  <th>สิทธิ์การใช้งาน (Permission)</th>
                  <th className="rbac-col">Owner</th>
                  <th className="rbac-col">Manager</th>
                  <th className="rbac-col">Cashier</th>
                  <th className="rbac-col">Staff</th>
                </tr>
              </thead>
              <tbody>
                {RBAC_PREVIEW_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td>{row.feature}</td>
                    <td className="rbac-col">
                      <span className={row.owner ? 'perm-yes' : 'perm-no'}>
                        {row.owner ? '✓' : '—'}
                      </span>
                    </td>
                    <td className="rbac-col">
                      <span className={row.manager ? 'perm-yes' : 'perm-no'}>
                        {row.manager ? '✓' : '—'}
                      </span>
                    </td>
                    <td className="rbac-col">
                      <span className={row.cashier ? 'perm-yes' : 'perm-no'}>
                        {row.cashier ? '✓' : '—'}
                      </span>
                    </td>
                    <td className="rbac-col">
                      <span className={row.staff ? 'perm-yes' : 'perm-no'}>
                        {row.staff ? '✓' : '—'}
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
