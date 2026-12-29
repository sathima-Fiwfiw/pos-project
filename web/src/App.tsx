import { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar/Sidebar';
import { Topbar } from './components/Topbar/Topbar';
import { api } from './lib/api';
import { AccountBranchPage } from './pages/AccountBranchPage/AccountBranchPage';
import { CategoriesPage } from './pages/CategoriesPage/CategoriesPage';
import { IngredientsRecipesPage } from './pages/IngredientsRecipesPage/IngredientsRecipesPage';
import { ProductsPage } from './pages/ProductsPage/ProductsPage';
import { SalesPage } from './pages/SalesPage/SalesPage';
import { StoresPage } from './pages/StoresPage/StoresPage';
import {
  BRANCH_OPTIONS,
  type BranchOption,
  type NavSectionId,
} from './types/category';
import './App.css';

const SECTION_META: Record<NavSectionId, { title: string }> = {
  sales: { title: 'ยอดขายและประวัติบิล' },
  stores: { title: 'ร้านค้าและการจัดการโต๊ะ' },
  categories: { title: 'หมวดหมู่สินค้า' },
  products: { title: 'รายการสินค้าและราคา' },
  ingredients: { title: 'วัตถุดิบและสูตรอาหาร' },
  recipes: { title: 'วัตถุดิบและสูตรอาหาร' },
  branches: { title: 'สาขาและพนักงาน' },
  roles: { title: 'สิทธิ์และการตรวจสอบ' },
};

const ACTIVE_SECTION_STORAGE_KEY = 'pos_active_section';
const SELECTED_BRANCH_STORAGE_KEY = 'pos_selected_branch';

function isValidSection(value: string): value is NavSectionId {
  return value in SECTION_META;
}

function getSectionFromHash(): NavSectionId | null {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  return isValidSection(hash) ? hash : null;
}

function getInitialSection(): NavSectionId {
  const fromHash = getSectionFromHash();
  if (fromHash) return fromHash;

  try {
    const saved = window.localStorage.getItem(ACTIVE_SECTION_STORAGE_KEY);
    if (saved && isValidSection(saved)) return saved;
  } catch {
    // Ignore storage errors in restricted browsing modes
  }

  return 'categories';
}

function getInitialBranchId(): string {
  try {
    const saved = window.localStorage.getItem(SELECTED_BRANCH_STORAGE_KEY);
    if (saved) return saved;
  } catch {
    // Ignore storage errors
  }
  return BRANCH_OPTIONS[0].id;
}

export function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>(getInitialSection);
  const [branches, setBranches] = useState<BranchOption[]>(BRANCH_OPTIONS);
  const [selectedBranchId, setSelectedBranchId] = useState(getInitialBranchId);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [focusRecipeSku, setFocusRecipeSku] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get<{ branches: BranchOption[] }>('/account/overview')
      .then((data) => {
        if (!active || !Array.isArray(data.branches) || data.branches.length === 0) {
          return;
        }
        setBranches(data.branches.map((b) => ({ id: b.id, name: b.name })));
        setSelectedBranchId((prev) =>
          data.branches.some((b) => b.id === prev) ? prev : data.branches[0].id
        );
      })
      .catch(() => {
        // Fallback to static BRANCH_OPTIONS when offline
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SELECTED_BRANCH_STORAGE_KEY, selectedBranchId);
    } catch {
      // Ignore storage errors
    }
  }, [selectedBranchId]);

  useEffect(() => {
    const targetHash = `#${activeSection}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
    try {
      window.localStorage.setItem(ACTIVE_SECTION_STORAGE_KEY, activeSection);
    } catch {
      // Ignore storage errors
    }
  }, [activeSection]);

  useEffect(() => {
    const syncFromLocation = () => {
      const next = getSectionFromHash();
      if (next) {
        setActiveSection(next);
      }
    };
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, []);

  const navigateToSection = (section: NavSectionId) => {
    if (section !== activeSection) {
      const targetHash = `#${section}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
      setActiveSection(section);
    }
  };

  const currentMeta = SECTION_META[activeSection];

  const handleTriggerSync = () => {
    setIsSyncing(true);
    window.setTimeout(() => setIsSyncing(false), 900);
  };

  const handleOpenRecipeForSku = (sku: string) => {
    setFocusRecipeSku(sku);
    navigateToSection('recipes');
  };

  const handleStoresChanged = useCallback((nextStores: BranchOption[]) => {
    if (nextStores.length === 0) return;
    setBranches(nextStores);
    setSelectedBranchId((prev) =>
      nextStores.some((b) => b.id === prev) ? prev : nextStores[0].id
    );
  }, []);

  const renderPage = () => {
    switch (activeSection) {
      case 'sales':
        return <SalesPage />;
      case 'stores':
        return (
          <StoresPage
            selectedBranchId={selectedBranchId}
            onSelectBranch={setSelectedBranchId}
            onStoresChanged={handleStoresChanged}
            onTriggerSync={handleTriggerSync}
          />
        );
      case 'categories':
        return <CategoriesPage onTriggerSync={handleTriggerSync} />;
      case 'products':
        return (
          <ProductsPage
            onTriggerSync={handleTriggerSync}
            onOpenRecipeForSku={handleOpenRecipeForSku}
          />
        );
      case 'ingredients':
        return (
          <IngredientsRecipesPage
            activeTab="ingredients"
            onChangeTab={navigateToSection}
            initialRecipeSku={focusRecipeSku}
            onTriggerSync={handleTriggerSync}
          />
        );
      case 'recipes':
        return (
          <IngredientsRecipesPage
            activeTab="recipes"
            onChangeTab={navigateToSection}
            initialRecipeSku={focusRecipeSku}
            onTriggerSync={handleTriggerSync}
          />
        );
      case 'branches':
        return <AccountBranchPage focusMode="branches" />;
      case 'roles':
        return <AccountBranchPage focusMode="roles" />;
    }
  };

  return (
    <div className="app-shell">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={navigateToSection}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <div className="app-main">
        <Topbar
          title={currentMeta.title}
          branches={branches}
          selectedBranchId={selectedBranchId}
          onSelectBranch={setSelectedBranchId}
          isSyncing={isSyncing}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <main className="app-content">{renderPage()}</main>
      </div>
    </div>
  );
}

export default App;
