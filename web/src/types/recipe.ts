export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  unitCost: number;
  stockQty: number;
  minQty?: number | null;
  isActive: boolean;
}

export interface RecipeItem {
  ingredientId: string;
  quantity: number;
}

export interface MenuRecipe {
  id: string;
  sku: string;
  name: string;
  category: string;
  sellingPrice: number;
  unitLabel: string;
  isActive: boolean;
  items: RecipeItem[];
}

export const INITIAL_INGREDIENTS: Ingredient[] = [
  { id: 'ing-1', name: 'ชาผงไทยสูตรเข้มข้น', unit: 'g', unitCost: 0.35, stockQty: 4200, isActive: true },
  { id: 'ing-2', name: 'นมข้นหวาน', unit: 'ml', unitCost: 0.12, stockQty: 6500, isActive: true },
  { id: 'ing-3', name: 'นมสดคาเนชัน', unit: 'ml', unitCost: 0.14, stockQty: 5800, isActive: true },
  { id: 'ing-4', name: 'น้ำแข็งบด', unit: 'g', unitCost: 0.01, stockQty: 25000, isActive: true },
  { id: 'ing-5', name: 'แก้ว + ฝา + หลอด', unit: 'ชุด', unitCost: 1.0, stockQty: 850, isActive: true },
  { id: 'ing-6', name: 'ไข่มุกบราวน์ชูการ์', unit: 'g', unitCost: 0.18, stockQty: 3200, isActive: true },
  { id: 'ing-7', name: 'ผงมัทฉะเกรดพิธีการ', unit: 'g', unitCost: 3.2, stockQty: 600, isActive: true },
  { id: 'ing-8', name: 'ข้าวหอมมะลิหุงสุก', unit: 'g', unitCost: 0.05, stockQty: 14000, isActive: true },
  { id: 'ing-9', name: 'กุ้งขาวสดแกะเปลือก', unit: 'g', unitCost: 0.42, stockQty: 4800, isActive: true },
  { id: 'ing-10', name: 'พริกเผา + เครื่องต้มยำ', unit: 'ชุด', unitCost: 14.0, stockQty: 120, isActive: true },
  { id: 'ing-11', name: 'ไข่ไก่เบอร์ 2', unit: 'ฟอง', unitCost: 4.5, stockQty: 240, isActive: true },
];

export const INITIAL_RECIPES: MenuRecipe[] = [
  {
    id: 'rec-1',
    sku: 'DRK-001',
    name: 'ชาไทยเย็น',
    category: 'เครื่องดื่ม',
    sellingPrice: 65,
    unitLabel: 'แก้ว',
    isActive: true,
    items: [
      { ingredientId: 'ing-1', quantity: 20 },
      { ingredientId: 'ing-2', quantity: 40 },
      { ingredientId: 'ing-3', quantity: 30 },
      { ingredientId: 'ing-4', quantity: 150 },
      { ingredientId: 'ing-5', quantity: 1 },
    ],
  },
  {
    id: 'rec-2',
    sku: 'BBL-004',
    name: 'ชานมไข่มุกไต้หวัน',
    category: 'ชานมไข่มุก',
    sellingPrice: 75,
    unitLabel: 'แก้ว',
    isActive: true,
    items: [
      { ingredientId: 'ing-1', quantity: 15 },
      { ingredientId: 'ing-2', quantity: 35 },
      { ingredientId: 'ing-3', quantity: 30 },
      { ingredientId: 'ing-6', quantity: 50 },
      { ingredientId: 'ing-4', quantity: 150 },
      { ingredientId: 'ing-5', quantity: 1 },
    ],
  },
  {
    id: 'rec-3',
    sku: 'DRK-008',
    name: 'มัทฉะลาเต้',
    category: 'เครื่องดื่ม',
    sellingPrice: 85,
    unitLabel: 'แก้ว',
    isActive: true,
    items: [
      { ingredientId: 'ing-7', quantity: 6 },
      { ingredientId: 'ing-3', quantity: 50 },
      { ingredientId: 'ing-4', quantity: 150 },
      { ingredientId: 'ing-5', quantity: 1 },
    ],
  },
  {
    id: 'rec-4',
    sku: 'FOD-012',
    name: 'ข้าวผัดกุ้ง',
    category: 'อาหารจานเดียว',
    sellingPrice: 120,
    unitLabel: 'จาน',
    isActive: true,
    items: [
      { ingredientId: 'ing-8', quantity: 200 },
      { ingredientId: 'ing-9', quantity: 70 },
      { ingredientId: 'ing-11', quantity: 1 },
    ],
  },
  {
    id: 'rec-5',
    sku: 'FOD-018',
    name: 'ต้มยำกุ้งน้ำข้น',
    category: 'อาหารจานเดียว',
    sellingPrice: 180,
    unitLabel: 'ชาม',
    isActive: true,
    items: [
      { ingredientId: 'ing-9', quantity: 110 },
      { ingredientId: 'ing-10', quantity: 1 },
      { ingredientId: 'ing-3', quantity: 60 },
    ],
  },
];
