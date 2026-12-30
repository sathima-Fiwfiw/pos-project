export interface Category {
  id: string;
  name: string;
  displayOrder: number;
  productCount: number;
  badgeColor: string;
  showOnTablet: boolean;
  // Missing on the built-in samples; the server always sends it.
  toKitchen?: boolean;
  isActive: boolean;
}

export interface CategoryFormValues {
  toKitchen: boolean;
  name: string;
  displayOrder: string;
  badgeColor: string;
  showOnTablet: boolean;
}

export interface BranchOption {
  id: string;
  name: string;
}

export interface BadgeColorOption {
  hex: string;
  label: string;
}

export type NavSectionId =
  | 'sales'
  | 'stores'
  | 'categories'
  | 'products'
  | 'ingredients'
  | 'recipes'
  | 'branches'
  | 'roles';

export const BADGE_COLORS: BadgeColorOption[] = [
  { hex: '#EA580C', label: 'ส้ม (Orange)' },
  { hex: '#D97706', label: 'เหลืองอำพัน (Amber)' },
  { hex: '#059669', label: 'เขียวมรกต (Emerald)' },
  { hex: '#0284C7', label: 'ฟ้า (Sky)' },
  { hex: '#DC2626', label: 'แดง (Red)' },
];

export const BRANCH_OPTIONS: BranchOption[] = [
  { id: 'main-bkk', name: 'สาขาหลัก — กรุงเทพ' },
];

export const INITIAL_CATEGORIES: Category[] = [
  {
    id: 'cat-1',
    name: 'เครื่องดื่ม',
    displayOrder: 1,
    productCount: 12,
    badgeColor: '#EA580C',
    showOnTablet: true,
    isActive: true,
  },
  {
    id: 'cat-2',
    name: 'ชานมไข่มุก',
    displayOrder: 2,
    productCount: 8,
    badgeColor: '#D97706',
    showOnTablet: true,
    isActive: true,
  },
  {
    id: 'cat-3',
    name: 'อาหารจานเดียว',
    displayOrder: 3,
    productCount: 15,
    badgeColor: '#059669',
    showOnTablet: true,
    isActive: true,
  },
  {
    id: 'cat-4',
    name: 'ของทานเล่น',
    displayOrder: 4,
    productCount: 6,
    badgeColor: '#0284C7',
    showOnTablet: true,
    isActive: true,
  },
  {
    id: 'cat-5',
    name: 'ของหวาน',
    displayOrder: 5,
    productCount: 5,
    badgeColor: '#EA580C',
    showOnTablet: false,
    isActive: false,
  },
];
