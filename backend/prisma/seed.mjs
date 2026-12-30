import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { addMenuImages } from './menu-images.mjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding pos_db with initial POS data...');

  // 1. Categories
  const categoryData = [
    { name: 'ก๋วยเตี๋ยว', displayOrder: 1, badgeColor: '#EA580C', showOnTablet: true, isActive: true },
    { name: 'เกาเหลา', displayOrder: 2, badgeColor: '#D97706', showOnTablet: true, isActive: true },
    { name: 'อาหารจานเดียว', displayOrder: 3, badgeColor: '#059669', showOnTablet: true, isActive: true },
    { name: 'ของทานเล่น', displayOrder: 4, badgeColor: '#0284C7', showOnTablet: true, isActive: true },
    { name: 'เครื่องดื่ม', displayOrder: 5, badgeColor: '#EA580C', showOnTablet: true, isActive: true },
    { name: 'ชานมไข่มุก', displayOrder: 6, badgeColor: '#D97706', showOnTablet: true, isActive: true },
    { name: 'ของหวาน', displayOrder: 7, badgeColor: '#DC2626', showOnTablet: false, isActive: false },
  ];

  const categories = {};
  for (const c of categoryData) {
    const saved = await prisma.category.upsert({
      where: { name: c.name },
      update: c,
      create: c,
    });
    categories[c.name] = saved;
  }

  // 2. Ingredients
  const ingredientData = [
    { name: 'ชาผงไทยสูตรเข้มข้น', unit: 'g', unitCost: 0.35, stockQty: 4200 },
    { name: 'นมข้นหวาน', unit: 'ml', unitCost: 0.12, stockQty: 6500 },
    { name: 'นมสดคาเนชัน', unit: 'ml', unitCost: 0.14, stockQty: 5800 },
    { name: 'น้ำแข็งบด', unit: 'g', unitCost: 0.01, stockQty: 25000 },
    { name: 'แก้ว + ฝา + หลอด', unit: 'ชุด', unitCost: 1.0, stockQty: 850 },
    { name: 'ไข่มุกบราวน์ชูการ์', unit: 'g', unitCost: 0.18, stockQty: 3200 },
    { name: 'ผงมัทฉะเกรดพิธีการ', unit: 'g', unitCost: 3.2, stockQty: 600 },
    { name: 'เมล็ดกาแฟคั่วกลาง', unit: 'g', unitCost: 0.85, stockQty: 3500 },
    { name: 'ผงโกโก้เข้มข้น', unit: 'g', unitCost: 0.55, stockQty: 2400 },
    { name: 'ข้าวหอมมะลิหุงสุก', unit: 'g', unitCost: 0.05, stockQty: 14000 },
    { name: 'กุ้งขาวสดแกะเปลือก', unit: 'g', unitCost: 0.42, stockQty: 4800 },
    { name: 'หมูกรอบหั่นชิ้น', unit: 'g', unitCost: 0.38, stockQty: 5200 },
    { name: 'พริกเผา + เครื่องต้มยำ', unit: 'ชุด', unitCost: 14.0, stockQty: 120 },
    { name: 'ไข่ไก่เบอร์ 2', unit: 'ฟอง', unitCost: 4.5, stockQty: 240 },
    { name: 'มันฝรั่งแช่แข็ง + ชีสซอส', unit: 'g', unitCost: 0.16, stockQty: 6000 },
  ];

  const ingredients = {};
  for (const ing of ingredientData) {
    const saved = await prisma.ingredient.upsert({
      where: { name: ing.name },
      update: ing,
      create: ing,
    });
    ingredients[ing.name] = saved;
  }

  // 3. Products
  const productData = [
    // --- เมนูร้านก๋วยเตี๋ยว (Tablet POS) ---
    {
      sku: 'NDL-001',
      name: 'บะหมี่หมูแดงแห้ง',
      categoryName: 'ก๋วยเตี๋ยว',
      price: 50,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FFF7ED',
      iconColor: '#C2410C',
    },
    {
      sku: 'NDL-002',
      name: 'เส้นเล็กน้ำใสลูกชิ้นปลาเยาวราชพิเศษ',
      categoryName: 'ก๋วยเตี๋ยว',
      price: 50,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FFF7ED',
      iconColor: '#C2410C',
    },
    {
      sku: 'NDL-003',
      name: 'เส้นใหญ่ต้มยำ',
      categoryName: 'ก๋วยเตี๋ยว',
      price: 55,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FFF1F2',
      iconColor: '#BE123C',
    },
    {
      sku: 'NDL-004',
      name: 'หมี่ขาวเย็นตาโฟ',
      categoryName: 'ก๋วยเตี๋ยว',
      price: 60,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FCE7F3',
      iconColor: '#BE185D',
    },
    {
      sku: 'NDL-005',
      name: 'วุ้นเส้นน้ำตก',
      categoryName: 'ก๋วยเตี๋ยว',
      price: 55,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FFEDD5',
      iconColor: '#9A3412',
    },
    {
      sku: 'NDL-006',
      name: 'บะหมี่เกี๊ยวหมูสับ',
      categoryName: 'ก๋วยเตี๋ยว',
      price: 60,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FEF3C7',
      iconColor: '#B45309',
    },
    {
      sku: 'NDL-007',
      name: 'ก๋วยเตี๋ยวแห้งพิเศษ',
      categoryName: 'ก๋วยเตี๋ยว',
      price: 70,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FFF7ED',
      iconColor: '#C2410C',
    },
    {
      sku: 'NDL-008',
      name: 'เส้นเล็กหมูตุ๋น',
      categoryName: 'ก๋วยเตี๋ยว',
      price: 60,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FFEDD5',
      iconColor: '#9A3412',
    },
    {
      sku: 'KHL-001',
      name: 'เกาเหลารวมมิตร',
      categoryName: 'เกาเหลา',
      price: 65,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FEF3C7',
      iconColor: '#B45309',
    },
    {
      sku: 'KHL-002',
      name: 'เกาเหลาหมูแดง',
      categoryName: 'เกาเหลา',
      price: 60,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FEF3C7',
      iconColor: '#B45309',
    },
    {
      sku: 'KHL-003',
      name: 'เกาเหลาต้มยำ',
      categoryName: 'เกาเหลา',
      price: 65,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FFF1F2',
      iconColor: '#BE123C',
    },
    {
      sku: 'KHL-004',
      name: 'เกาเหลาเย็นตาโฟ',
      categoryName: 'เกาเหลา',
      price: 65,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชาม',
      iconBg: '#FCE7F3',
      iconColor: '#BE185D',
    },
    {
      sku: 'SNK-011',
      name: 'เกี๊ยวทอดกรอบ',
      categoryName: 'ของทานเล่น',
      price: 40,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'จาน',
      iconBg: '#F0F9FF',
      iconColor: '#0369A1',
    },
    {
      sku: 'SNK-012',
      name: 'ลูกชิ้นลวก',
      categoryName: 'ของทานเล่น',
      price: 40,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'จาน',
      iconBg: '#F0F9FF',
      iconColor: '#0369A1',
    },
    {
      sku: 'SNK-013',
      name: 'เกี๊ยวหมูลวก',
      categoryName: 'ของทานเล่น',
      price: 45,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'จาน',
      iconBg: '#F0F9FF',
      iconColor: '#0369A1',
    },
    {
      sku: 'SNK-014',
      name: 'หมูแดงจานเล็ก',
      categoryName: 'ของทานเล่น',
      price: 50,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'จาน',
      iconBg: '#FFF7ED',
      iconColor: '#C2410C',
    },
    {
      sku: 'DRK-011',
      name: 'น้ำเปล่า',
      categoryName: 'เครื่องดื่ม',
      price: 10,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ขวด',
      iconBg: '#EFF6FF',
      iconColor: '#1D4ED8',
    },
    {
      sku: 'DRK-012',
      name: 'ชาเย็น',
      categoryName: 'เครื่องดื่ม',
      price: 30,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'แก้ว',
      iconBg: '#FEF3C7',
      iconColor: '#B45309',
    },
    // --- เมนูอาหารและเครื่องดื่มเพิ่มเติม ---
    {
      sku: 'DRK-001',
      name: 'ชาไทยเย็น',
      categoryName: 'เครื่องดื่ม',
      price: 65,
      isAvailable: true,
      stockMode: 'ตัดสต็อกตามสูตร',
      unitLabel: 'แก้ว',
      iconBg: '#FEF3C7',
      iconColor: '#B45309',
    },
    {
      sku: 'BBL-004',
      name: 'ชานมไข่มุกไต้หวัน',
      categoryName: 'ชานมไข่มุก',
      price: 75,
      isAvailable: true,
      stockMode: 'ตัดสต็อกตามสูตร',
      unitLabel: 'แก้ว',
      iconBg: '#FFEDD5',
      iconColor: '#C2410C',
    },
    {
      sku: 'FOD-012',
      name: 'ข้าวผัดกุ้ง',
      categoryName: 'อาหารจานเดียว',
      price: 120,
      isAvailable: true,
      stockMode: 'ตัดสต็อกตามสูตร',
      unitLabel: 'จาน',
      iconBg: '#ECFDF5',
      iconColor: '#047857',
    },
    {
      sku: 'SNK-003',
      name: 'เฟรนช์ฟรายส์ชีส',
      categoryName: 'ของทานเล่น',
      price: 95,
      isAvailable: true,
      stockMode: 'ตัดสต็อกตามสูตร',
      unitLabel: 'จาน',
      iconBg: '#F0F9FF',
      iconColor: '#0369A1',
    },
    {
      sku: 'FOD-018',
      name: 'ต้มยำกุ้งน้ำข้น',
      categoryName: 'อาหารจานเดียว',
      price: 180,
      isAvailable: true,
      stockMode: 'ตัดสต็อกตามสูตร',
      unitLabel: 'ชาม',
      iconBg: '#FFF1F2',
      iconColor: '#BE123C',
    },
    {
      sku: 'DRK-008',
      name: 'มัทฉะลาเต้',
      categoryName: 'เครื่องดื่ม',
      price: 85,
      isAvailable: false,
      stockMode: 'ปิดขายชั่วคราว',
      unitLabel: 'แก้ว',
      iconBg: '#ECFDF5',
      iconColor: '#047857',
    },
    {
      sku: 'DRK-002',
      name: 'อเมริกาโน่เย็น',
      categoryName: 'เครื่องดื่ม',
      price: 60,
      isAvailable: true,
      stockMode: 'ตัดสต็อกตามสูตร',
      unitLabel: 'แก้ว',
      iconBg: '#F3F4F6',
      iconColor: '#374151',
    },
    {
      sku: 'DRK-005',
      name: 'โกโก้เย็นเข้มข้น',
      categoryName: 'เครื่องดื่ม',
      price: 70,
      isAvailable: true,
      stockMode: 'ตัดสต็อกตามสูตร',
      unitLabel: 'แก้ว',
      iconBg: '#FFEDD5',
      iconColor: '#9A3412',
    },
    {
      sku: 'FOD-015',
      name: 'กะเพราหมูกรอบไข่ดาว',
      categoryName: 'อาหารจานเดียว',
      price: 125,
      isAvailable: true,
      stockMode: 'ตัดสต็อกตามสูตร',
      unitLabel: 'จาน',
      iconBg: '#ECFDF5',
      iconColor: '#047857',
    },
    {
      sku: 'SNK-007',
      name: 'นักเก็ตไก่ทอด (6 ชิ้น)',
      categoryName: 'ของทานเล่น',
      price: 89,
      isAvailable: true,
      stockMode: 'ขายหน้าร้าน',
      unitLabel: 'ชุด',
      iconBg: '#F0F9FF',
      iconColor: '#0369A1',
    },
    {
      sku: 'DST-001',
      name: 'บิงซูมะม่วงน้ำดอกไม้',
      categoryName: 'ของหวาน',
      price: 165,
      isAvailable: false,
      stockMode: 'ปิดขายชั่วคราว',
      unitLabel: 'ถ้วย',
      iconBg: '#FEF3C7',
      iconColor: '#B45309',
    },
  ];

  const products = {};
  for (const p of productData) {
    const { categoryName, ...rest } = p;
    const saved = await prisma.product.upsert({
      where: { sku: p.sku },
      update: { ...rest, categoryId: categories[categoryName]?.id ?? null },
      create: { ...rest, categoryId: categories[categoryName]?.id ?? null },
    });
    products[p.sku] = saved;
  }

  // 4. Recipes
  const recipeMap = {
    'DRK-001': [
      ['ชาผงไทยสูตรเข้มข้น', 20],
      ['นมข้นหวาน', 40],
      ['นมสดคาเนชัน', 30],
      ['น้ำแข็งบด', 150],
      ['แก้ว + ฝา + หลอด', 1],
    ],
    'BBL-004': [
      ['ชาผงไทยสูตรเข้มข้น', 15],
      ['นมข้นหวาน', 35],
      ['นมสดคาเนชัน', 30],
      ['ไข่มุกบราวน์ชูการ์', 50],
      ['น้ำแข็งบด', 150],
      ['แก้ว + ฝา + หลอด', 1],
    ],
    'DRK-008': [
      ['ผงมัทฉะเกรดพิธีการ', 6],
      ['นมสดคาเนชัน', 50],
      ['น้ำแข็งบด', 150],
      ['แก้ว + ฝา + หลอด', 1],
    ],
    'DRK-002': [
      ['เมล็ดกาแฟคั่วกลาง', 18],
      ['น้ำแข็งบด', 160],
      ['แก้ว + ฝา + หลอด', 1],
    ],
    'DRK-005': [
      ['ผงโกโก้เข้มข้น', 25],
      ['นมข้นหวาน', 35],
      ['นมสดคาเนชัน', 40],
      ['น้ำแข็งบด', 150],
      ['แก้ว + ฝา + หลอด', 1],
    ],
    'FOD-012': [
      ['ข้าวหอมมะลิหุงสุก', 200],
      ['กุ้งขาวสดแกะเปลือก', 70],
      ['ไข่ไก่เบอร์ 2', 1],
    ],
    'FOD-015': [
      ['ข้าวหอมมะลิหุงสุก', 200],
      ['หมูกรอบหั่นชิ้น', 95],
      ['ไข่ไก่เบอร์ 2', 1],
    ],
    'FOD-018': [
      ['กุ้งขาวสดแกะเปลือก', 110],
      ['พริกเผา + เครื่องต้มยำ', 1],
      ['นมสดคาเนชัน', 60],
    ],
    'SNK-003': [['มันฝรั่งแช่แข็ง + ชีสซอส', 180]],
  };

  for (const [sku, rows] of Object.entries(recipeMap)) {
    const product = products[sku];
    if (!product) continue;
    for (const [ingName, quantity] of rows) {
      const ing = ingredients[ingName];
      if (!ing) continue;
      await prisma.recipeItem.upsert({
        where: {
          productId_ingredientId: {
            productId: product.id,
            ingredientId: ing.id,
          },
        },
        update: { quantity },
        create: {
          productId: product.id,
          ingredientId: ing.id,
          quantity,
        },
      });
    }
  }

  // 5. Branches
  const branchData = [
    { code: 'HQ-BKK', name: 'สาขาหลัก — กรุงเทพ', terminalInfo: 'Tablet POS 2 เครื่อง', status: 'active' },
    { code: 'BR-CBR', name: 'สาขาชลบุรี (บางแสน)', terminalInfo: 'Tablet POS 1 เครื่อง', status: 'active' },
    { code: 'BR-CNX', name: 'สาขาเชียงใหม่ (นิมมาน)', terminalInfo: 'กำลังติดตั้งระบบ', status: 'setup' },
  ];

  const branches = {};
  for (const b of branchData) {
    const saved = await prisma.branch.upsert({
      where: { code: b.code },
      update: b,
      create: b,
    });
    branches[b.code] = saved;
  }

  // 5.5 Default 12 tables for main branch (matches Tablet POS initial layout)
  if (branches['HQ-BKK']) {
    const existingTables = await prisma.diningTable.count({
      where: { branchId: branches['HQ-BKK'].id },
    });
    if (existingTables === 0) {
      await prisma.diningTable.createMany({
        data: Array.from({ length: 12 }, (_, idx) => ({
          branchId: branches['HQ-BKK'].id,
          name: String(idx + 1),
          zone: 'โซนหลัก',
          seats: 4,
          displayOrder: idx + 1,
          isActive: true,
        })),
      });
    }
  }

  // 6. Roles
  const roleData = [
    { code: 'OWNER', name: 'Owner', label: 'Owner — เจ้าของร้าน', badgeBg: '#FFF4ED', badgeColor: '#C2410C' },
    { code: 'MANAGER', name: 'Manager', label: 'Manager — ตั้งค่าร้าน', badgeBg: '#FFF7ED', badgeColor: '#C2410C' },
    { code: 'CASHIER', name: 'Cashier', label: 'Cashier — หน้าร้าน', badgeBg: '#F0F9FF', badgeColor: '#0369A1' },
    { code: 'STAFF', name: 'Staff', label: 'Staff — รับออเดอร์', badgeBg: '#ECFDF5', badgeColor: '#047857' },
  ];

  const roles = {};
  for (const r of roleData) {
    const saved = await prisma.role.upsert({
      where: { code: r.code },
      update: r,
      create: r,
    });
    roles[r.code] = saved;
  }

  // 7. Users
  const userData = [
    {
      name: 'สมชาย ใจดี',
      initials: 'สช',
      meta: 'สาขาหลัก กรุงเทพ • POS Terminal 1',
      avatarBg: '#FFEDDC',
      avatarColor: '#C2410C',
      branchCode: 'HQ-BKK',
      roleCode: 'CASHIER',
    },
    {
      name: 'มะลิ รักงาน',
      initials: 'มล',
      meta: 'สาขาหลัก กรุงเทพ • รับออเดอร์โต๊ะ',
      avatarBg: '#ECFDF5',
      avatarColor: '#047857',
      branchCode: 'HQ-BKK',
      roleCode: 'STAFF',
    },
    {
      name: 'สุดา พูนสุข',
      initials: 'สด',
      meta: 'ดูแลทั้ง 3 สาขา • Web Config Back-Office',
      avatarBg: '#FEF3C7',
      avatarColor: '#B45309',
      branchCode: 'HQ-BKK',
      roleCode: 'MANAGER',
    },
    {
      name: 'ธนา เจริญสุข',
      initials: 'ธน',
      meta: 'สาขาชลบุรี (บางแสน) • POS Terminal 1',
      avatarBg: '#F0F9FF',
      avatarColor: '#0369A1',
      branchCode: 'BR-CBR',
      roleCode: 'CASHIER',
    },
  ];

  for (const u of userData) {
    const { branchCode, roleCode, ...rest } = u;
    await prisma.user.upsert({
      where: { name: u.name },
      update: {
        ...rest,
        branchId: branches[branchCode]?.id ?? null,
        roleId: roles[roleCode].id,
      },
      create: {
        ...rest,
        branchId: branches[branchCode]?.id ?? null,
        roleId: roles[roleCode].id,
      },
    });
  }

  await addMenuImages(prisma);

  console.log('Seed completed successfully!');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
