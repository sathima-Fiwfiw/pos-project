import { useEffect, useRef, useState } from 'react';
import { ChevronDownIcon, MenuIcon, StoreIcon } from '../Icons';
import type { BranchOption } from '../../types/category';
import './Topbar.css';

interface TopbarProps {
  title: string;
  subtitle: string;
  branches: BranchOption[];
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
  isSyncing?: boolean;
  onOpenMobileMenu: () => void;
}

export function Topbar({
  title,
  subtitle,
  branches,
  selectedBranchId,
  onSelectBranch,
  isSyncing = false,
  onOpenMobileMenu,
}: TopbarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedBranch =
    branches.find((b) => b.id === selectedBranchId) ?? branches[0];

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDropdownOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button
          type="button"
          className="topbar__menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="เปิดเมนูนำทาง"
        >
          <MenuIcon size={18} />
        </button>
        <div className="topbar__title-group">
          <h1 className="topbar__title">{title}</h1>
          <p className="topbar__subtitle">{subtitle}</p>
        </div>
      </div>

      <div className="topbar__actions">
        <div className="topbar__sync-pill" role="status" aria-live="polite">
          <span
            className={`topbar__sync-dot ${isSyncing ? 'topbar__sync-dot--pulse' : ''}`}
            aria-hidden="true"
          />
          <span>{isSyncing ? 'กำลังซิงก์ Tablet POS...' : 'ซิงก์กับ Tablet POS'}</span>
        </div>

        <div className="topbar__branch-wrap" ref={dropdownRef}>
          <button
            type="button"
            className="topbar__branch-btn"
            aria-haspopup="listbox"
            aria-expanded={dropdownOpen}
            onClick={() => setDropdownOpen((prev) => !prev)}
          >
            <StoreIcon size={14} className="topbar__branch-icon" />
            <span className="topbar__branch-name">{selectedBranch?.name}</span>
            <ChevronDownIcon size={14} className="topbar__branch-chevron" />
          </button>

          {dropdownOpen && (
            <ul
              className="topbar__branch-menu"
              role="listbox"
              aria-label="เลือกสาขา"
            >
              {branches.map((branch) => {
                const isSelected = branch.id === selectedBranchId;
                return (
                  <li key={branch.id} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      className={`topbar__branch-option ${
                        isSelected ? 'topbar__branch-option--selected' : ''
                      }`}
                      onClick={() => {
                        onSelectBranch(branch.id);
                        setDropdownOpen(false);
                      }}
                    >
                      <span>{branch.name}</span>
                      {isSelected && <span className="topbar__branch-check">✓</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </header>
  );
}
