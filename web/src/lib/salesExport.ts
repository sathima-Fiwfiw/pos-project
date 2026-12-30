import * as XLSX from 'xlsx';
import { rankMenus, type CountedSale } from './bestSellers';
import { toLocalDateKey } from './date';

interface ExportedSale extends CountedSale {
  id: string;
  time: number;
  table: string;
  total: number;
  discount: number;
  method: string;
  voided?: { reason: string };
}

// bills: the rows on screen. ranked: every sale in the chosen days.
export function exportSales(
  bills: ExportedSale[],
  ranked: ExportedSale[],
  tableLabel: (table: string) => string,
  filename: string
) {
  const billRows = XLSX.utils.json_to_sheet(
    bills.map((sale) => ({
      วันที่: toLocalDateKey(sale.time),
      เวลา: new Date(sale.time).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      เลขบิล: sale.id,
      โต๊ะ: tableLabel(sale.table),
      รายการ: sale.items.map((i) => `${i.name} × ${i.qty}`).join(', '),
      ชำระโดย: sale.method,
      ส่วนลด: sale.discount,
      ยอดสุทธิ: sale.total,
      สถานะ: sale.voided ? 'ยกเลิก' : 'ชำระแล้ว',
      เหตุผลยกเลิก: sale.voided?.reason ?? '',
    }))
  );
  const menuRows = XLSX.utils.json_to_sheet(
    rankMenus(ranked).map((menu, i) => ({
      อันดับ: i + 1,
      เมนู: menu.name,
      จำนวนที่ขาย: menu.qty,
      ยอดก่อนส่วนลด: menu.amount,
    }))
  );
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, billRows, 'บิล');
  XLSX.utils.book_append_sheet(wb, menuRows, 'เมนูขายดี');
  XLSX.writeFile(wb, filename);
}
