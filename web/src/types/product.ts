export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  isAvailable: boolean;
  stockMode: string;
  recipeCost: number;
  iconBg: string;
  iconColor: string;
  imageUrl?: string | null;
}

export interface ProductFormValues {
  name: string;
  sku: string;
  category: string;
  price: string;
  isAvailable: boolean;
  imageUrl: string | null;
}

export const PRODUCT_CATEGORY_STYLES: Record<
  string,
  { bg: string; color: string }
> = {
  เครื่องดื่ม: { bg: '#FFF7ED', color: '#C2410C' },
  ชานมไข่มุก: { bg: '#FFFBEB', color: '#B45309' },
  อาหารจานเดียว: { bg: '#ECFDF5', color: '#047857' },
  ของทานเล่น: { bg: '#F0F9FF', color: '#0369A1' },
  ของหวาน: { bg: '#F1F5F9', color: '#475569' },
};

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-1',
    name: 'ชาไทยเย็น',
    sku: 'DRK-001',
    category: 'เครื่องดื่ม',
    price: 65,
    isAvailable: true,
    stockMode: 'ตัดสต็อกตามสูตร',
    recipeCost: 18.5,
    iconBg: '#FEF3C7',
    iconColor: '#B45309',
  },
  {
    id: 'prod-2',
    name: 'ชานมไข่มุกไต้หวัน',
    sku: 'BBL-004',
    category: 'ชานมไข่มุก',
    price: 75,
    isAvailable: true,
    stockMode: 'ตัดสต็อกตามสูตร',
    recipeCost: 22.4,
    iconBg: '#FFEDD5',
    iconColor: '#C2410C',
  },
  {
    id: 'prod-3',
    name: 'ข้าวผัดกุ้ง',
    sku: 'FOD-012',
    category: 'อาหารจานเดียว',
    price: 120,
    isAvailable: true,
    stockMode: 'ตัดสต็อกตามสูตร',
    recipeCost: 44.0,
    iconBg: '#ECFDF5',
    iconColor: '#047857',
  },
  {
    id: 'prod-4',
    name: 'เฟรนช์ฟรายส์ชีส',
    sku: 'SNK-003',
    category: 'ของทานเล่น',
    price: 95,
    isAvailable: true,
    stockMode: 'ขายหน้าร้าน',
    recipeCost: 31.0,
    iconBg: '#F0F9FF',
    iconColor: '#0369A1',
  },
  {
    id: 'prod-5',
    name: 'ต้มยำกุ้งน้ำข้น',
    sku: 'FOD-018',
    category: 'อาหารจานเดียว',
    price: 180,
    isAvailable: true,
    stockMode: 'ตัดสต็อกตามสูตร',
    recipeCost: 68.5,
    iconBg: '#FFF1F2',
    iconColor: '#BE123C',
  },
  {
    id: 'prod-6',
    name: 'มัทฉะลาเต้',
    sku: 'DRK-008',
    category: 'เครื่องดื่ม',
    price: 85,
    isAvailable: false,
    stockMode: 'ปิดขายชั่วคราว',
    recipeCost: 29.0,
    iconBg: '#ECFDF5',
    iconColor: '#047857',
  },
];
