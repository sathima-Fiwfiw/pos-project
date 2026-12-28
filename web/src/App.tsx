import { useState } from 'react';
import { Sidebar } from './components/Sidebar/Sidebar';
import { Topbar } from './components/Topbar/Topbar';
import { AccountBranchPage } from './pages/AccountBranchPage/AccountBranchPage';
import { CategoriesPage } from './pages/CategoriesPage/CategoriesPage';
import { IngredientsRecipesPage } from './pages/IngredientsRecipesPage/IngredientsRecipesPage';
import { ProductsPage } from './pages/ProductsPage/ProductsPage';
import { BRANCH_OPTIONS, type NavSectionId } from './types/category';
import './App.css';

const SECTION_META: Record<NavSectionId, { title: string; subtitle: string }> = {
  categories: {
    title: 'หมวดหมู่สินค้า',
    subtitle: 'จัดกลุ่มเมนูและลำดับการแสดงผลบน Tablet POS',
  },
  products: {
    title: 'รายการสินค้าและราคา',
    subtitle: 'จัดการเมนู ราคาขาย รหัส SKU และสถานะเปิดขาย',
  },
  ingredients: {
    title: 'วัตถุดิบและสูตรอาหาร',
    subtitle: 'ฐานข้อมูลวัตถุดิบและสูตรตัดสต็อกต่อแก้ว/จาน',
  },
  recipes: {
    title: 'วัตถุดิบและสูตรอาหาร',
    subtitle: 'ฐานข้อมูลวัตถุดิบและสูตรตัดสต็อกต่อแก้ว/จาน',
  },
  branches: {
    title: 'สาขาและพนักงาน',
    subtitle: 'ภาพรวมเจ้าของร้าน สาขา พนักงาน และสิทธิ์',
  },
  roles: {
    title: 'สิทธิ์และการตรวจสอบ',
    subtitle: 'ภาพรวมบทบาทการทำงานและสิทธิ์การใช้งาน (Sprint 2)',
  },
};

export function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('categories');
  const [selectedBranchId, setSelectedBranchId] = useState(BRANCH_OPTIONS[0].id);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [focusRecipeSku, setFocusRecipeSku] = useState<string | null>(null);

  const currentMeta = SECTION_META[activeSection];

  const handleTriggerSync = () => {
    setIsSyncing(true);
    window.setTimeout(() => setIsSyncing(false), 900);
  };

  const handleOpenRecipeForSku = (sku: string) => {
    setFocusRecipeSku(sku);
    setActiveSection('recipes');
  };

  const renderPage = () => {
    switch (activeSection) {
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
            onChangeTab={(tab) => setActiveSection(tab)}
            initialRecipeSku={focusRecipeSku}
            onTriggerSync={handleTriggerSync}
          />
        );
      case 'recipes':
        return (
          <IngredientsRecipesPage
            activeTab="recipes"
            onChangeTab={(tab) => setActiveSection(tab)}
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
        onSelectSection={setActiveSection}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <div className="app-main">
        <Topbar
          title={currentMeta.title}
          subtitle={currentMeta.subtitle}
          branches={BRANCH_OPTIONS}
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
