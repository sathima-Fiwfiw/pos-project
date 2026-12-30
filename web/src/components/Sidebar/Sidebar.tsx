import type { ReactNode } from 'react';
import {
  BookIcon,
  CloseIcon,
  DollarIcon,
  FolderIcon,
  HexagonIcon,
  PosGridIcon,
  ShieldIcon,
  StoreIcon,
  TagIcon,
  UsersIcon,
} from '../Icons';
import type { NavSectionId } from '../../types/category';
import { useAuth } from '../../lib/auth';
import { useLowStockCount } from '../../lib/stock';
import './Sidebar.css';

interface NavItemConfig {
  id: NavSectionId;
  label: string;
  icon: ReactNode;
  badge?: string;
}

const STORE_CONFIG_ITEMS: NavItemConfig[] = [
  { id: 'sales', label: 'ยอดขายและบิล', icon: <DollarIcon size={18} /> },
  { id: 'stores', label: 'ร้านค้าและโต๊ะ', icon: <StoreIcon size={18} /> },
  { id: 'categories', label: 'หมวดหมู่สินค้า', icon: <FolderIcon size={18} /> },
  { id: 'products', label: 'รายการสินค้าและราคา', icon: <TagIcon size={18} /> },
  { id: 'ingredients', label: 'วัตถุดิบ', icon: <HexagonIcon size={18} /> },
  { id: 'recipes', label: 'สูตรอาหาร', icon: <BookIcon size={18} /> },
];

const ORG_ITEMS: NavItemConfig[] = [
  { id: 'branches', label: 'สาขาและพนักงาน', icon: <UsersIcon size={18} /> },
  { id: 'roles', label: 'สิทธิ์และการตรวจสอบ', icon: <ShieldIcon size={18} /> },
];

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user, signOut } = useAuth();
  const lowStock = useLowStockCount();
  const handleSelect = (id: NavSectionId) => {
    onSelectSection(id);
    onCloseMobile();
  };

  return (
    <>
      {isMobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`sidebar ${isMobileOpen ? 'sidebar--open' : ''}`}
        aria-label="เมนูหลักระบบหลังบ้าน"
      >
        <div className="sidebar__top">
          <div className="sidebar__brand">
            <div className="sidebar__logo-box" aria-hidden="true">
              <PosGridIcon size={18} />
            </div>
            <div className="sidebar__brand-text">
              <div className="sidebar__brand-row">
                <span className="sidebar__brand-name">POS Config</span>
              </div>
            </div>
            <button
              type="button"
              className="sidebar__mobile-close"
              onClick={onCloseMobile}
              aria-label="ปิดเมนู"
            >
              <CloseIcon size={16} />
            </button>
          </div>

          <nav className="sidebar__nav">
            <div className="sidebar__group">
              <div className="sidebar__group-label">ตั้งค่าร้าน</div>
              <ul className="sidebar__list" role="list">
                {STORE_CONFIG_ITEMS.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`sidebar__item ${isActive ? 'sidebar__item--active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => handleSelect(item.id)}
                      >
                        <span className="sidebar__item-icon">{item.icon}</span>
                        <span className="sidebar__item-label">{item.label}</span>
                        {item.id === 'ingredients' && lowStock > 0 && (
                          <span className="sidebar__low-badge" title="วัตถุดิบใกล้หมด">
                            {lowStock}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="sidebar__group">
              <div className="sidebar__group-label">โครงสร้างองค์กร</div>
              <ul className="sidebar__list" role="list">
                {ORG_ITEMS.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`sidebar__item sidebar__item--with-badge ${
                          isActive ? 'sidebar__item--active' : ''
                        }`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => handleSelect(item.id)}
                      >
                        <span className="sidebar__item-left">
                          <span className="sidebar__item-icon">{item.icon}</span>
                          <span className="sidebar__item-label">{item.label}</span>
                        </span>
                        {item.badge && <span className="sidebar__sprint-badge">{item.badge}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </nav>
        </div>

        <div className="sidebar__footer">
          <div className="sidebar__owner-card">
            <div className="sidebar__owner-avatar" aria-hidden="true">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="sidebar__owner-info">
              <div className="sidebar__owner-name">{user.name}</div>
              <button type="button" className="sidebar__logout" onClick={signOut}>
                ออกจากระบบ
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
