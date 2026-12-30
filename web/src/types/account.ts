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

export const HIERARCHY_NODES: HierarchyNode[] = [
  {
    id: 'owner',
    eyebrow: 'ACCOUNT ROOT',
    eyebrowColor: '#EA580C',
    title: 'Admin',
    subtitle: 'ผู้ดูแลระบบ',
    subtitleAccent: true,
    caption: 'เจ้าของบัญชีหลัก',
    relationToNext: '1 : M',
    relationColor: '#EA580C',
    variant: 'root',
    detail: 'ผู้ดูแลระบบสามารถจัดการเมนู ราคา วัตถุดิบ สูตรอาหาร และภาพรวมทุกสาขาจาก Web Config ส่วนกลาง',
  },
  {
    id: 'branches',
    eyebrow: 'MULTI-LOCATION',
    eyebrowColor: '#0284C7',
    title: 'Branches',
    subtitle: '',
    caption: 'กทม.',
    relationToNext: '1 : M',
    relationColor: '#0284C7',
    variant: 'default',
    detail: 'แต่ละสาขาซิงก์รายการสินค้าและราคาจากส่วนกลางไปยังเครื่อง Tablet POS ประจำสาขาโดยอัตโนมัติ',
  },
  {
    id: 'users',
    eyebrow: 'POS ACCOUNTS',
    eyebrowColor: '#059669',
    title: 'Users',
    subtitle: '',
    caption: 'ผูกประจำสาขา',
    relationToNext: '1 : 1',
    relationColor: '#059669',
    variant: 'default',
    detail: 'บัญชีสาขาใช้เข้าแท็บเล็ต POS และผูกกับสาขาหนึ่งสาขา บัญชีครัวเห็นเฉพาะจอครัว บัญชี Admin เข้าได้ทั้งเว็บหลังบ้านและแท็บเล็ต',
  },
  {
    id: 'role',
    eyebrow: 'ACCESS LEVEL',
    eyebrowColor: '#475569',
    title: 'Role',
    subtitle: 'Admin / สาขา POS / ครัว',
    caption: 'บทบาทการทำงาน',
    relationToNext: '1 : M',
    relationColor: '#D97706',
    variant: 'default',
    detail: 'บัญชี 1 บัญชีมี 1 บทบาท เพื่อควบคุมขอบเขตการใช้งานระหว่างหน้าร้าน POS และหลังบ้าน Web Config',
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

export interface RbacPreviewRow {
  feature: string;
  admin: boolean;
  branch: boolean;
  kitchen: boolean;
}

export const RBAC_PREVIEW_ROWS: RbacPreviewRow[] = [
  { feature: 'จัดการหมวดหมู่ สินค้า ราคา ร้าน และโต๊ะ (เว็บหลังบ้าน)', admin: true, branch: false, kitchen: false },
  { feature: 'ดูต้นทุน แก้สูตร รับของ และดูยอดขาย', admin: true, branch: false, kitchen: false },
  { feature: 'จัดการบัญชีผู้ใช้', admin: true, branch: false, kitchen: false },
  { feature: 'สั่งอาหาร รวมโต๊ะ รับชำระเงิน (แท็บเล็ต)', admin: true, branch: true, kitchen: false },
  { feature: 'ตั้งของหมด และเปิดปิดร้าน', admin: true, branch: true, kitchen: false },
  { feature: 'ดูใบสั่งและกดเสร็จ (จอครัว)', admin: false, branch: false, kitchen: true },
];
