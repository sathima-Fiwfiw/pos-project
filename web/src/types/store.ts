export interface DiningTableItem {
  id: string;
  name: string;
  zone: string;
  seats: number;
  displayOrder: number;
  isActive: boolean;
  branchId: string;
}

export interface StoreItem {
  id: string;
  code: string;
  name: string;
  terminalInfo: string;
  status: 'active' | 'setup';
  isOpen: boolean;
  phone: string;
  address: string;
  taxId: string;
  vatRate: number;
  serviceChargeRate: number;
  promptPayId: string;
  receiptHeader: string;
  receiptFooter: string;
  staffCount: number;
  tableCount: number;
  tables: DiningTableItem[];
}
