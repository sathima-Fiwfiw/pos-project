export interface HierarchyNode {
  id: string;
  eyebrow: string;
  eyebrowColor: string;
  title: string;
  subtitle: string;
  subtitleAccent?: boolean;
  caption: string;
  relationToNext?: string;
  relationColor?: string;
  variant: 'root' | 'default' | 'sprint2';
  detail: string;
}

export interface BranchItem {
  id: string;
  name: string;
  code: string;
  staffCount: number;
  terminalInfo: string;
  status: 'active' | 'setup';
}

export interface SampleUser {
  id: string;
  initials: string;
  avatarBg: string;
  avatarColor: string;
  name: string;
  meta: string;
  roleLabel: string;
  roleBg: string;
  roleColor: string;
}

export const HIERARCHY_NODES: HierarchyNode[] = [
  {
    id: 'owner',
    eyebrow: 'ACCOUNT ROOT',
    eyebrowColor: '#EA580C',
    title: '1 Owner',
    subtitle: 'คุณสมศักดิ์',
    subtitleAccent: true,
    caption: 'เจ้าของบัญชีหลัก',
    relationToNext: '1 : M',
    relationColor: '#EA580C',
    variant: 'root',
    detail: 'เจ้าของบัญชีสามารถจัดการเมนู ราคา วัตถุดิบ สูตรอาหาร และภาพรวมทุกสาขาจาก Web Config ส่วนกลาง',
  },
  {
    id: 'branches',
    eyebrow: 'MULTI-LOCATION',
    eyebrowColor: '#0284C7',
    title: 'Branches',
    subtitle: '3 สาขา / แฟรนไชส์',
    caption: 'กทม. • ชลบุรี • เชียงใหม่',
    relationToNext: '1 : M',
    relationColor: '#0284C7',
    variant: 'default',
    detail: 'แต่ละสาขาซิงก์รายการสินค้าและราคาจากส่วนกลางไปยังเครื่อง Tablet POS ประจำสาขาโดยอัตโนมัติ',
  },
  {
    id: 'users',
    eyebrow: 'POS ACCOUNTS',
    eyebrowColor: '#059669',
    title: 'Staff Users',
    subtitle: '9 พนักงาน POS',
    caption: 'ผูกประจำสาขา',
    relationToNext: '1 : 1',
    relationColor: '#059669',
    variant: 'default',
    detail: 'พนักงานแต่ละคนมีบัญชีเข้าใช้งานแยกเฉพาะตัว ผูกกับสาขาที่ประจำและบันทึกชื่อผู้ทำรายการบนบิล',
  },
  {
    id: 'role',
    eyebrow: 'ACCESS LEVEL',
    eyebrowColor: '#475569',
    title: 'Role',
    subtitle: 'Admin / Cashier / Staff',
    caption: 'บทบาทการทำงาน',
    relationToNext: '1 : M',
    relationColor: '#D97706',
    variant: 'default',
    detail: 'พนักงาน 1 คนมี 1 บทบาทหลัก เพื่อควบคุมขอบเขตการใช้งานระหว่างหน้าร้าน POS และหลังบ้าน Web Config',
  },
  {
    id: 'permissions',
    eyebrow: 'SPRINT 2 DETAIL',
    eyebrowColor: '#B45309',
    title: 'Permissions',
    subtitle: 'RBAC & Audit Log',
    subtitleAccent: true,
    caption: 'สิทธิ์ย่อยรายฟีเจอร์',
    variant: 'sprint2',
    detail: 'Sprint 2 จะเปิดการตั้งค่าสิทธิ์ย่อยระดับปุ่ม/เมนู (เช่น ยกเลิกบิล, ให้ส่วนลด, ดูต้นทุน) พร้อมบันทึก Audit Log',
  },
];

export const BRANCH_LIST: BranchItem[] = [
  {
    id: 'b-1',
    name: 'สาขาหลัก — กรุงเทพ',
    code: 'HQ-BKK',
    staffCount: 4,
    terminalInfo: 'Tablet POS 2 เครื่อง',
    status: 'active',
  },
  {
    id: 'b-2',
    name: 'สาขาชลบุรี (บางแสน)',
    code: 'BR-CBR',
    staffCount: 3,
    terminalInfo: 'Tablet POS 1 เครื่อง',
    status: 'active',
  },
  {
    id: 'b-3',
    name: 'สาขาเชียงใหม่ (นิมมาน)',
    code: 'BR-CNX',
    staffCount: 2,
    terminalInfo: 'กำลังติดตั้งระบบ',
    status: 'setup',
  },
];

export const SAMPLE_USERS: SampleUser[] = [
  {
    id: 'u-1',
    initials: 'สช',
    avatarBg: '#FFEDDC',
    avatarColor: '#C2410C',
    name: 'สมชาย ใจดี',
    meta: 'สาขาหลัก กรุงเทพ • POS Terminal 1',
    roleLabel: 'Cashier — หน้าร้าน',
    roleBg: '#F0F9FF',
    roleColor: '#0369A1',
  },
  {
    id: 'u-2',
    initials: 'มล',
    avatarBg: '#ECFDF5',
    avatarColor: '#047857',
    name: 'มะลิ รักงาน',
    meta: 'สาขาหลัก กรุงเทพ • รับออเดอร์โต๊ะ',
    roleLabel: 'Staff — รับออเดอร์',
    roleBg: '#ECFDF5',
    roleColor: '#047857',
  },
  {
    id: 'u-3',
    initials: 'สด',
    avatarBg: '#FEF3C7',
    avatarColor: '#B45309',
    name: 'สุดา พูนสุข',
    meta: 'ดูแลทั้ง 3 สาขา • Web Config Back-Office',
    roleLabel: 'Manager — ตั้งค่าร้าน',
    roleBg: '#FFF7ED',
    roleColor: '#C2410C',
  },
];

export interface RbacPreviewRow {
  feature: string;
  owner: boolean;
  manager: boolean;
  cashier: boolean;
  staff: boolean;
}

export const RBAC_PREVIEW_ROWS: RbacPreviewRow[] = [
  { feature: 'จัดการหมวดหมู่ สินค้า และราคา (Web Config)', owner: true, manager: true, cashier: false, staff: false },
  { feature: 'ดูต้นทุนวัตถุดิบและแก้ไขสูตรอาหาร', owner: true, manager: true, cashier: false, staff: false },
  { feature: 'เปิดโต๊ะ / สั่งอาหาร / รวมโต๊ะบน Tablet POS', owner: true, manager: true, cashier: true, staff: true },
  { feature: 'รับชำระเงิน / แยกบิล / ปิดโต๊ะ', owner: true, manager: true, cashier: true, staff: false },
  { feature: 'ยกเลิกบิล / ให้ส่วนลดพิเศษ + บันทึก Audit Log', owner: true, manager: true, cashier: false, staff: false },
];
