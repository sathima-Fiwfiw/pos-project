import * as XLSX from 'xlsx';

export interface ImportedProductRow {
  name: string;
  sku?: string;
  category?: string;
  price?: number;
  isAvailable?: boolean;
}

export interface ImportedIngredientRow {
  name: string;
  unit: string;
  unitCost: number;
  stockQty?: number;
}

export interface ImportedRecipeIngredient {
  name: string;
  quantity: number;
  unit?: string;
}

export interface ImportedRecipeRow {
  productName: string;
  ingredients: ImportedRecipeIngredient[];
}

export interface ParsedExcelRow<T> {
  rowNumber: number;
  data: T;
  error?: string;
  note?: string;
}

export interface LoadedWorkbook {
  workbook: XLSX.WorkBook;
  sheetNames: string[];
}

export async function loadExcelWorkbook(file: File): Promise<LoadedWorkbook> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  return {
    workbook,
    sheetNames: workbook.SheetNames,
  };
}

function normalizeHeader(raw: string): string {
  return raw
    .replace(/\r?\n/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[\s_/\-|★*[\]()]+/g, '');
}

function toStringValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\r?\n/g, ' ').trim();
}

function toNumberValue(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : Number.NaN;
  }
  const str = toStringValue(value);
  if (!str || str === '-' || str === '—') return Number.NaN;
  const cleaned = str.replace(/[฿,\s]/g, '');
  if (!cleaned) return Number.NaN;
  return Number.parseFloat(cleaned);
}

function isSummaryOrFooterText(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  return (
    t.startsWith('รวม /') ||
    t.startsWith('รวมงบ') ||
    t.startsWith('รวมทั้ง') ||
    t.startsWith('เฉลี่ย') ||
    t.startsWith('แก้ได้เฉพาะ') ||
    t.startsWith('ราคาขายที่กรอก') ||
    t.startsWith('ราคาขายกรอก') ||
    t.startsWith('กรอกช่องสีเหลือง') ||
    t.startsWith('หมายเหตุ:') ||
    t.startsWith('ตัวเลขทุกช่อง') ||
    t.startsWith('ปริมาณน้ำซุป')
  );
}

function normalizeUnit(raw: string): string {
  const t = raw.trim();
  if (!t) return 'g';
  if (t === 'กรัม') return 'g';
  if (t === 'กิโลกรัม') return 'kg';
  if (t === 'มล.' || t === 'มิลลิลิตร') return 'ml';
  if (t === 'ลิตร') return 'L';
  return t;
}

// Stock, cost and recipes are stored in the smallest unit; kg and L exist only on screen and in files.
const LARGE_UNITS: Record<string, { unit: string; factor: number }> = {
  kg: { unit: 'g', factor: 1000 },
  L: { unit: 'ml', factor: 1000 },
};

const round6 = (value: number) => Math.round(value * 1e6) / 1e6;

export function baseUnit(unit: string): { unit: string; factor: number } {
  return LARGE_UNITS[unit] ?? { unit, factor: 1 };
}

export function toBaseAmount(amount: number, unit: string): number {
  return round6(amount * baseUnit(unit).factor);
}

export function toBaseCost(cost: number, unit: string): number {
  return round6(cost / baseUnit(unit).factor);
}

// Re-express a typed amount or cost when the unit changes within weight or volume.
export function switchUnit(
  value: string,
  from: string,
  to: string,
  kind: 'amount' | 'cost'
): string {
  const number = Number.parseFloat(value);
  if (Number.isNaN(number) || baseUnit(from).unit !== baseUnit(to).unit) return value;
  const ratio = baseUnit(from).factor / baseUnit(to).factor;
  return String(round6(kind === 'amount' ? number * ratio : number / ratio));
}

export function formatAmount(amount: number, unit: string): string {
  const large = Object.entries(LARGE_UNITS).find(([, base]) => base.unit === unit);
  const [shown, label] =
    large && amount >= large[1].factor ? [amount / large[1].factor, large[0]] : [amount, unit];
  return `${shown.toLocaleString(undefined, { maximumFractionDigits: 3 })} ${label}`;
}

function matchColumnIndex(
  headers: string[],
  exactAliases: string[],
  containsAliases: string[] = []
): number {
  const normExact = exactAliases.map(normalizeHeader);
  for (let i = 0; i < headers.length; i++) {
    if (headers[i] && normExact.includes(headers[i])) return i;
  }
  const normContains = containsAliases.map(normalizeHeader);
  for (let i = 0; i < headers.length; i++) {
    if (headers[i] && normContains.some((alias) => headers[i].includes(alias))) {
      return i;
    }
  }
  return -1;
}

function detectHeaderRow(
  matrix: unknown[][],
  keyKeywords: string[]
): { headerRowIdx: number; normHeaders: string[] } {
  const normKeywords = keyKeywords.map(normalizeHeader);
  const scanLimit = Math.min(matrix.length, 10);

  let bestIdx = 0;
  let bestScore = -1;
  let bestHeaders: string[] = [];

  for (let r = 0; r < scanLimit; r++) {
    const row = matrix[r] ?? [];
    const normRow = row.map((cell) => normalizeHeader(toStringValue(cell)));
    let score = 0;
    for (const cell of normRow) {
      if (!cell) continue;
      if (normKeywords.some((kw) => cell === kw || cell.includes(kw))) {
        score++;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = r;
      bestHeaders = normRow;
    }
  }

  return { headerRowIdx: bestIdx, normHeaders: bestHeaders };
}

export function pickDefaultProductSheet(sheetNames: string[]): string {
  const priorityMatchers = [
    (n: string) => n.includes('สรุปต้นทุน'),
    (n: string) => n.includes('เมนู') || n.includes('สินค้า'),
    (n: string) => n.includes('สูตรอาหาร'),
    (n: string) => n.toLowerCase().includes('product') || n.toLowerCase().includes('menu'),
  ];
  for (const match of priorityMatchers) {
    const found = sheetNames.find(match);
    if (found) return found;
  }
  return sheetNames[0] ?? '';
}

export function pickDefaultIngredientSheet(sheetNames: string[]): string {
  const priorityMatchers = [
    (n: string) => n.includes('ราคาวัตถุดิบ'),
    (n: string) => n.includes('วัตถุดิบ'),
    (n: string) => n.toLowerCase().includes('ingredient'),
  ];
  for (const match of priorityMatchers) {
    const found = sheetNames.find(match);
    if (found) return found;
  }
  return sheetNames[0] ?? '';
}

export function pickDefaultRecipeSheet(sheetNames: string[]): string {
  const priorityMatchers = [
    (n: string) => n.includes('สูตรอาหาร'),
    (n: string) => n.includes('สูตร'),
    (n: string) => n.toLowerCase().includes('recipe'),
  ];
  for (const match of priorityMatchers) {
    const found = sheetNames.find(match);
    if (found) return found;
  }
  return sheetNames[0] ?? '';
}

export function parseProductsSheet(
  workbook: XLSX.WorkBook,
  sheetName: string
): ParsedExcelRow<ImportedProductRow>[] {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (matrix.length < 2) return [];

  const { headerRowIdx, normHeaders } = detectHeaderRow(matrix, [
    'ชื่อเมนู',
    'ชื่อสินค้า',
    'รายการสินค้า',
    'หมวดหมู่',
    'ราคาขาย',
    'ราคา',
    'product',
    'name',
    'price',
  ]);

  const idxName = matchColumnIndex(
    normHeaders,
    ['ชื่อสินค้า', 'ชื่อเมนู', 'รายการสินค้า', 'เมนู', 'สินค้า', 'name', 'product', 'productname'],
    ['ชื่อเมนูตามป้าย', 'ชื่อเมนู', 'ชื่อสินค้า', 'รายการสินค้า']
  );
  const idxVersion = matchColumnIndex(
    normHeaders,
    ['เวอร์ชัน', 'หน่วยขาย', 'version', 'variant'],
    ['เวอร์ชันวัตถุดิบ', 'เวอร์ชัน', 'หน่วยขาย']
  );
  const idxSku = matchColumnIndex(
    normHeaders,
    ['รหัสsku', 'sku', 'รหัส', 'รหัสสินค้า', 'code']
  );
  const idxCategory = matchColumnIndex(
    normHeaders,
    ['หมวดหมู่', 'หมวด', 'category', 'group'],
    ['หมวดหมู่']
  );
  const idxPriceOverride = matchColumnIndex(
    normHeaders,
    ['ปรับราคาขายที่นี่รวมvat', 'ปรับราคาขายที่นี่'],
    ['ปรับราคาขาย']
  );
  const idxPriceMain = matchColumnIndex(
    normHeaders,
    [
      'ราคาขายรวมvatที่ใช้คำนวณ',
      'ราคาขายรวมvatกรอกที่นี่',
      'ราคาขายรวมvat',
      'ราคาขาย',
      'ราคา',
      'price',
      'sellingprice',
    ],
    ['ราคาขายรวมvat', 'ราคาขาย']
  );
  const idxStatus = matchColumnIndex(
    normHeaders,
    ['เปิดขาย', 'สถานะ', 'สถานะเมนู', 'status', 'available', 'isavailable'],
    ['สถานะ']
  );

  if (idxName === -1) return [];

  interface RawParsedProduct {
    rowNumber: number;
    baseName: string;
    version: string;
    sku?: string;
    category?: string;
    price?: number;
    hasPrice: boolean;
    isAvailable?: boolean;
    statusText: string;
  }

  const collected: RawParsedProduct[] = [];
  let currentSectionCategory = '';

  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] ?? [];
    const col0 = toStringValue(row[0]);
    const rawName = toStringValue(row[idxName]);

    // Track section divider banners like "▌ ขนมปังปิ้ง (Toast)"
    if (col0.startsWith('▌')) {
      const cleanedSection = col0.replace(/^▌\s*/, '').trim();
      if (cleanedSection) currentSectionCategory = cleanedSection;
      continue;
    }

    const rawCategory =
      idxCategory >= 0 ? toStringValue(row[idxCategory]) : '';
    if (rawCategory.startsWith('▌')) {
      const cleanedSection = rawCategory.replace(/^▌\s*/, '').trim();
      if (cleanedSection) currentSectionCategory = cleanedSection;
      continue;
    }

    // Skip empty, summary, or footer rows
    if (!rawName || isSummaryOrFooterText(rawName) || isSummaryOrFooterText(col0)) {
      continue;
    }

    const statusText = idxStatus >= 0 ? toStringValue(row[idxStatus]) : '';
    const statusLower = statusText.toLowerCase();

    // Skip discontinued items explicitly marked as not sold in shop
    if (statusText.includes('ไม่มีเมนูนี้ในร้าน')) {
      continue;
    }

    const version = idxVersion >= 0 ? toStringValue(row[idxVersion]) : '';
    const sku = idxSku >= 0 ? toStringValue(row[idxSku]).toUpperCase() : '';

    const overrideNum =
      idxPriceOverride >= 0 ? toNumberValue(row[idxPriceOverride]) : Number.NaN;
    const mainNum =
      idxPriceMain >= 0 ? toNumberValue(row[idxPriceMain]) : Number.NaN;
    const price = !Number.isNaN(overrideNum) ? overrideNum : mainNum;
    const hasPrice = !Number.isNaN(price) && price >= 0;

    let explicitAvailable: boolean | undefined;
    if (
      statusLower &&
      (statusLower.includes('ยังไม่เปิดขาย') ||
        statusLower.startsWith('ปิด') ||
        ['false', '0', 'no', 'n', 'ไม่'].includes(statusLower))
    ) {
      explicitAvailable = false;
    } else if (
      statusLower &&
      (statusLower.includes('ใช้งาน') ||
        statusLower.startsWith('เปิด') ||
        ['true', '1', 'yes', 'y', 'ใช่'].includes(statusLower))
    ) {
      explicitAvailable = true;
    }

    const isAvailable = hasPrice
      ? (explicitAvailable ?? true)
      : explicitAvailable === false
        ? false
        : undefined;

    collected.push({
      rowNumber: r + 1,
      baseName: rawName,
      version,
      sku: sku || undefined,
      category: rawCategory || currentSectionCategory || undefined,
      price: hasPrice ? Math.round(price * 100) / 100 : undefined,
      hasPrice,
      isAvailable,
      statusText,
    });
  }

  // Count duplicate menu names so multi-version rows get disambiguated with "(version)"
  const nameCounts = new Map<string, number>();
  for (const item of collected) {
    const key = item.baseName.toLowerCase();
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  return collected.map((item) => {
    const isDuplicateName = (nameCounts.get(item.baseName.toLowerCase()) ?? 0) > 1;
    const finalName =
      isDuplicateName &&
      item.version &&
      !item.baseName.endsWith(`(${item.version})`)
        ? `${item.baseName} (${item.version})`
        : item.baseName;

    let note: string | undefined;
    if (!item.hasPrice) {
      note = 'ยังไม่ระบุราคา (เมนูใหม่ ฿0 · ปิดขาย / เมนูเดิมคงไว้)';
    }

    return {
      rowNumber: item.rowNumber,
      data: {
        name: finalName,
        sku: item.sku,
        category: item.category,
        price: item.price,
        isAvailable: item.isAvailable,
      },
      note,
    };
  });
}

export function parseIngredientsSheet(
  workbook: XLSX.WorkBook,
  sheetName: string
): ParsedExcelRow<ImportedIngredientRow>[] {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (matrix.length < 2) return [];

  const { headerRowIdx, normHeaders } = detectHeaderRow(matrix, [
    'ชื่อวัตถุดิบ',
    'รายการวัตถุดิบ',
    'หน่วยที่ใช้ในสูตร',
    'หน่วย',
    'ราคาต่อหน่วย',
    'ต้นทุน',
    'ingredient',
    'unitcost',
  ]);

  const idxName = matchColumnIndex(
    normHeaders,
    [
      'ชื่อวัตถุดิบเครื่องปรุง',
      'ชื่อวัตถุดิบ',
      'รายการวัตถุดิบ',
      'รายการวัตถุดิบเครื่องปรุง',
      'วัตถุดิบ',
      'ชื่อ',
      'name',
      'ingredient',
      'ingredientname',
    ],
    ['ชื่อวัตถุดิบ', 'รายการวัตถุดิบ']
  );
  const idxUnit = matchColumnIndex(
    normHeaders,
    ['หน่วยที่ใช้ในสูตร', 'หน่วยนับ', 'หน่วย', 'unit'],
    ['หน่วย']
  );
  const idxUnitCostPreVat = matchColumnIndex(
    normHeaders,
    [
      'ต้นทุนต่อหน่วย',
      'ต้นทุนหน่วย',
      'ต้นทุน',
      'unitcost',
      'cost',
      'ราคาต่อหน่วยก่อนvatบาทสูตร',
      'ราคาต่อหน่วยก่อนvat',
      'ราคาต่อหน่วยบาท',
    ],
    ['ราคาต่อหน่วยก่อนvat', 'ต้นทุนต่อหน่วย', 'ราคาต่อหน่วย']
  );
  const idxUnitCostIncVat = matchColumnIndex(
    normHeaders,
    ['ราคาต่อหน่วยรวมvatบาทสูตร', 'ราคาต่อหน่วยรวมvat'],
    ['ราคาต่อหน่วยรวมvat']
  );
  const idxPackQty = matchColumnIndex(
    normHeaders,
    ['ขนาดบรรจุที่ซื้อจำนวนใหญ่', 'ขนาดบรรจุ'],
    ['ขนาดบรรจุ']
  );
  const idxPackPrice = matchColumnIndex(
    normHeaders,
    ['ราคาเต็มต่อแพ็คบาท', 'ราคาเต็มต่อแพ็ค'],
    ['ราคาเต็มต่อแพ็ค']
  );
  const idxCostRate = matchColumnIndex(
    normHeaders,
    ['อัตราคิดต้นทุน%'],
    ['อัตราคิดต้นทุน']
  );
  const idxStock = matchColumnIndex(
    normHeaders,
    ['คงเหลือ', 'จำนวนคงเหลือ', 'สต็อก', 'สต็อกตั้งต้น', 'stockqty', 'stock', 'qty'],
    ['คงเหลือ', 'สต็อก']
  );

  if (idxName === -1) return [];

  interface RawParsedIngredient {
    rowNumber: number;
    name: string;
    unit: string;
    unitCost: number;
    stockQty?: number;
    error?: string;
  }

  const collected: RawParsedIngredient[] = [];

  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] ?? [];
    const col0 = toStringValue(row[0]);
    const rawName = toStringValue(row[idxName]);

    if (
      !rawName ||
      col0.startsWith('▌') ||
      rawName.startsWith('▌') ||
      isSummaryOrFooterText(rawName) ||
      isSummaryOrFooterText(col0)
    ) {
      continue;
    }

    const rawUnit = idxUnit >= 0 ? toStringValue(row[idxUnit]) : '';
    let unitCost =
      idxUnitCostPreVat >= 0 ? toNumberValue(row[idxUnitCostPreVat]) : Number.NaN;
    if (Number.isNaN(unitCost) && idxUnitCostIncVat >= 0) {
      unitCost = toNumberValue(row[idxUnitCostIncVat]);
    }
    if (Number.isNaN(unitCost) && idxPackQty >= 0 && idxPackPrice >= 0) {
      const packQty = toNumberValue(row[idxPackQty]);
      const packPrice = toNumberValue(row[idxPackPrice]);
      const rate =
        idxCostRate >= 0 && !Number.isNaN(toNumberValue(row[idxCostRate]))
          ? toNumberValue(row[idxCostRate])
          : 100;
      if (packQty > 0 && !Number.isNaN(packPrice)) {
        unitCost = (packPrice / packQty) * (rate / 100);
      }
    }

    const rawStock = idxStock >= 0 ? toStringValue(row[idxStock]) : '';
    const hasStock = rawStock !== '';
    const stockQty = hasStock ? toNumberValue(row[idxStock]) : undefined;

    // Skip stray note lines that have no unit and no numeric cost at all
    if (!rawUnit && Number.isNaN(unitCost)) {
      continue;
    }

    const errors: string[] = [];
    if (Number.isNaN(unitCost) || unitCost < 0) {
      errors.push('ต้นทุนไม่ถูกต้อง');
    }
    if (hasStock && (Number.isNaN(stockQty) || (stockQty ?? -1) < 0)) {
      errors.push('สต็อกไม่ถูกต้อง');
    }

    const unit = normalizeUnit(rawUnit);
    collected.push({
      rowNumber: r + 1,
      name: rawName,
      unit: baseUnit(unit).unit,
      unitCost: Number.isNaN(unitCost) ? 0 : toBaseCost(unitCost, unit),
      stockQty:
        hasStock && stockQty !== undefined && !Number.isNaN(stockQty)
          ? toBaseAmount(stockQty, unit)
          : undefined,
      error: errors.length > 0 ? errors.join(', ') : undefined,
    });
  }

  // Disambiguate ingredients that share the same name with different units (e.g. ข้าวสวย (g) vs ข้าวสวย (ถ้วย))
  const nameCounts = new Map<string, number>();
  for (const item of collected) {
    nameCounts.set(item.name, (nameCounts.get(item.name) ?? 0) + 1);
  }

  return collected.map((item) => {
    const finalName =
      (nameCounts.get(item.name) ?? 0) > 1
        ? `${item.name} (${item.unit})`
        : item.name;
    return {
      rowNumber: item.rowNumber,
      data: {
        name: finalName,
        unit: item.unit,
        unitCost: item.unitCost,
        stockQty: item.stockQty,
      },
      error: item.error,
    };
  });
}

export function parseRecipesSheet(
  workbook: XLSX.WorkBook,
  sheetName: string
): ParsedExcelRow<ImportedRecipeRow>[] {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (matrix.length < 2) return [];

  const { headerRowIdx, normHeaders } = detectHeaderRow(matrix, [
    'ชื่อเมนู',
    'ชื่อสินค้า',
    'วัตถุดิบ1',
    'เครื่องปรุง1',
    'ชื่อวัตถุดิบ',
    'ปริมาณ',
    'recipe',
    'ingredient',
  ]);

  const idxName = matchColumnIndex(
    normHeaders,
    ['ชื่อเมนูตามป้ายเมนูร้าน', 'ชื่อเมนู', 'ชื่อสินค้า', 'เมนู', 'สินค้า', 'productname', 'name'],
    ['ชื่อเมนูตามป้าย', 'ชื่อเมนู', 'ชื่อสินค้า']
  );
  if (idxName === -1) return [];

  const idxVersion = matchColumnIndex(
    normHeaders,
    ['เวอร์ชัน', 'หน่วยขาย', 'version', 'variant'],
    ['เวอร์ชันวัตถุดิบ', 'เวอร์ชัน', 'หน่วยขาย']
  );
  const idxStatus = matchColumnIndex(
    normHeaders,
    ['สถานะเมนู', 'สถานะ', 'status'],
    ['สถานะ']
  );

  // Detect horizontal triplets: (วัตถุดิบ N / เครื่องปรุง N, ปริมาณ, หน่วย)
  interface Slot {
    nameCol: number;
    qtyCol: number;
    unitCol: number;
  }
  const slots: Slot[] = [];
  for (let c = 0; c < normHeaders.length; c++) {
    const h = normHeaders[c];
    const isSlotHeader =
      /^วัตถุดิบ\d+$/.test(h) ||
      /^เครื่องปรุง\d+$/.test(h) ||
      /^ingredient\d+$/.test(h);
    if (!isSlotHeader) continue;

    const next1 = normHeaders[c + 1] ?? '';
    const next2 = normHeaders[c + 2] ?? '';
    if (next1.includes('ปริมาณ') || next1 === 'qty' || next1 === 'quantity') {
      slots.push({
        nameCol: c,
        qtyCol: c + 1,
        unitCol: next2.includes('หน่วย') || next2 === 'unit' ? c + 2 : -1,
      });
    }
  }

  // Fallback for simple tall template: ชื่อเมนู | ชื่อวัตถุดิบ | ปริมาณ | หน่วย
  if (slots.length === 0) {
    const idxSingleIng = matchColumnIndex(
      normHeaders,
      ['ชื่อวัตถุดิบ', 'วัตถุดิบ', 'ingredient', 'ingredientname'],
      ['วัตถุดิบ']
    );
    const idxSingleQty = matchColumnIndex(
      normHeaders,
      ['ปริมาณ', 'จำนวน', 'quantity', 'qty'],
      ['ปริมาณ']
    );
    const idxSingleUnit = matchColumnIndex(
      normHeaders,
      ['หน่วย', 'หน่วยนับ', 'unit'],
      ['หน่วย']
    );
    if (idxSingleIng === -1 || idxSingleQty === -1) return [];

    const grouped = new Map<
      string,
      { rowNumber: number; productName: string; ingredients: ImportedRecipeIngredient[] }
    >();
    for (let r = headerRowIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] ?? [];
      const col0 = toStringValue(row[0]);
      const productName = toStringValue(row[idxName]);
      if (!productName || col0.startsWith('▌') || isSummaryOrFooterText(productName)) {
        continue;
      }
      const ingName = toStringValue(row[idxSingleIng]);
      const qty = toNumberValue(row[idxSingleQty]);
      const unit = idxSingleUnit >= 0 ? normalizeUnit(toStringValue(row[idxSingleUnit])) : undefined;
      if (!ingName || Number.isNaN(qty) || qty <= 0) continue;

      const line = unit
        ? { name: ingName, quantity: toBaseAmount(qty, unit), unit: baseUnit(unit).unit }
        : { name: ingName, quantity: qty, unit };

      const key = productName.toLowerCase();
      const existing = grouped.get(key);
      if (existing) {
        existing.ingredients.push(line);
      } else {
        grouped.set(key, {
          rowNumber: r + 1,
          productName,
          ingredients: [line],
        });
      }
    }

    return Array.from(grouped.values()).map((g) => ({
      rowNumber: g.rowNumber,
      data: {
        productName: g.productName,
        ingredients: g.ingredients,
      },
    }));
  }

  interface RawRecipeRow {
    rowNumber: number;
    baseName: string;
    version: string;
    ingredients: ImportedRecipeIngredient[];
  }

  const collected: RawRecipeRow[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] ?? [];
    const col0 = toStringValue(row[0]);
    const rawName = toStringValue(row[idxName]);
    if (
      col0.startsWith('▌') ||
      !rawName ||
      isSummaryOrFooterText(rawName) ||
      isSummaryOrFooterText(col0)
    ) {
      continue;
    }

    const statusText = idxStatus >= 0 ? toStringValue(row[idxStatus]) : '';
    if (statusText.includes('ไม่มีเมนูนี้ในร้าน')) {
      continue;
    }

    const version = idxVersion >= 0 ? toStringValue(row[idxVersion]) : '';
    const ingredients: ImportedRecipeIngredient[] = [];

    for (const slot of slots) {
      const ingName = toStringValue(row[slot.nameCol]);
      const qty = toNumberValue(row[slot.qtyCol]);
      if (!ingName || Number.isNaN(qty) || qty <= 0) continue;
      const rawUnit = slot.unitCol >= 0 ? toStringValue(row[slot.unitCol]) : '';
      const unit = rawUnit ? normalizeUnit(rawUnit) : undefined;
      ingredients.push({
        name: ingName,
        quantity: toBaseAmount(qty, unit ?? ''),
        unit: unit && baseUnit(unit).unit,
      });
    }

    if (ingredients.length === 0) continue;

    collected.push({
      rowNumber: r + 1,
      baseName: rawName,
      version,
      ingredients,
    });
  }

  const nameCounts = new Map<string, number>();
  for (const item of collected) {
    const key = item.baseName.toLowerCase();
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  return collected.map((item) => {
    const isDuplicateName = (nameCounts.get(item.baseName.toLowerCase()) ?? 0) > 1;
    const productName =
      isDuplicateName &&
      item.version &&
      !item.baseName.endsWith(`(${item.version})`)
        ? `${item.baseName} (${item.version})`
        : item.baseName;

    return {
      rowNumber: item.rowNumber,
      data: {
        productName,
        ingredients: item.ingredients,
      },
    };
  });
}

export function formatUnitCost(cost: number): string {
  if (cost > 0 && cost < 1) {
    return `฿${cost.toFixed(4)}`;
  }
  return `฿${cost.toFixed(2)}`;
}

export function downloadProductsTemplate() {
  const rows = [
    {
      ชื่อสินค้า: 'บะหมี่เป็ดย่าง',
      'รหัส SKU': 'NDL-020',
      หมวดหมู่: 'ก๋วยเตี๋ยว',
      ราคาขาย: 75,
      เปิดขาย: 'เปิด',
    },
    {
      ชื่อสินค้า: 'ชามะนาวเย็น',
      'รหัส SKU': 'DRK-020',
      หมวดหมู่: 'เครื่องดื่ม',
      ราคาขาย: 45,
      เปิดขาย: 'เปิด',
    },
  ];
  const sheet = XLSX.utils.json_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 26 },
    { wch: 14 },
    { wch: 18 },
    { wch: 12 },
    { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'เมนูอาหาร');
  XLSX.writeFile(wb, 'template-products.xlsx');
}

export function downloadIngredientsTemplate() {
  const rows = [
    {
      ชื่อวัตถุดิบ: 'เส้นบะหมี่ไข่',
      หน่วย: 'g',
      ต้นทุนต่อหน่วย: 0.08,
      คงเหลือ: 5000,
    },
    {
      ชื่อวัตถุดิบ: 'ลูกชิ้นปลา',
      หน่วย: 'ชิ้น',
      ต้นทุนต่อหน่วย: 2.5,
      คงเหลือ: 300,
    },
  ];
  const sheet = XLSX.utils.json_to_sheet(rows);
  sheet['!cols'] = [{ wch: 26 }, { wch: 12 }, { wch: 16 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'วัตถุดิบ');
  XLSX.writeFile(wb, 'template-ingredients.xlsx');
}

export function downloadRecipesTemplate() {
  const rows = [
    {
      ชื่อเมนู: 'ชาไทยเย็น',
      ชื่อวัตถุดิบ: 'ชาผงไทย',
      ปริมาณ: 15,
      หน่วย: 'g',
    },
    {
      ชื่อเมนู: 'ชาไทยเย็น',
      ชื่อวัตถุดิบ: 'นมข้นหวาน',
      ปริมาณ: 30,
      หน่วย: 'ml',
    },
  ];
  const sheet = XLSX.utils.json_to_sheet(rows);
  sheet['!cols'] = [{ wch: 26 }, { wch: 24 }, { wch: 12 }, { wch: 10 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'สูตรอาหาร');
  XLSX.writeFile(wb, 'template-recipes.xlsx');
}

// --- Goods received -------------------------------------------------------

export interface ReceiptRow {
  ingredientId: string;
  name: string;
  // In the ingredient's own unit.
  quantity: number;
  unit: string;
  totalCost: number;
}

export function parseReceiptsSheet(
  workbook: XLSX.WorkBook,
  sheetName: string,
  ingredients: { id: string; name: string; unit: string }[]
): ParsedExcelRow<ReceiptRow>[] {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
    header: 1,
    defval: '',
    blankrows: true,
  });
  const headers = (matrix[0] ?? []).map((h) => toStringValue(h).replace(/\s/g, ''));
  const column = (...names: string[]) => headers.findIndex((h) => names.includes(h));
  const iName = column('วัตถุดิบ', 'ชื่อวัตถุดิบ');
  const iQty = column('จำนวน');
  const iUnit = column('หน่วย');
  const iCost = column('ราคารวม', 'ราคารวม(บาท)');
  if (iName < 0 || iQty < 0 || iCost < 0) return [];

  const byName = new Map(ingredients.map((i) => [i.name.trim().toLowerCase(), i]));
  return matrix.flatMap((row, r) => {
    const name = toStringValue(row[iName]);
    if (r === 0 || !name) return [];
    const ingredient = byName.get(name.toLowerCase());
    const typedUnit = iUnit >= 0 ? toStringValue(row[iUnit]) : '';
    const unit = typedUnit ? normalizeUnit(typedUnit) : (ingredient?.unit ?? '');
    const quantity = toNumberValue(row[iQty]);
    const totalCost = toNumberValue(row[iCost]);

    const errors: string[] = [];
    if (!ingredient) errors.push('ไม่พบวัตถุดิบชื่อนี้');
    else if (baseUnit(unit).unit !== baseUnit(ingredient.unit).unit) {
      errors.push(`หน่วยต้องเป็น ${ingredient.unit}`);
    }
    if (!(quantity > 0)) errors.push('จำนวนต้องมากกว่า 0');
    if (!(totalCost >= 0)) errors.push('ราคารวมไม่ถูกต้อง');

    // A file in kg for a stock kept in g is converted; a legacy kg stock is left alone.
    const factor = ingredient ? baseUnit(unit).factor / baseUnit(ingredient.unit).factor : 1;
    return [
      {
        rowNumber: r + 1,
        data: {
          ingredientId: ingredient?.id ?? '',
          name,
          quantity: round6(quantity * factor),
          unit: ingredient?.unit ?? unit,
          totalCost,
        },
        error: errors.length > 0 ? errors.join(', ') : undefined,
      },
    ];
  });
}

export function downloadReceiptsTemplate(ingredients: { name: string; unit: string }[]) {
  const sample = ingredients.slice(0, 2).map((i) => ({
    วัตถุดิบ: i.name,
    จำนวน: 1,
    หน่วย: i.unit,
    ราคารวม: 100,
  }));
  const sheet = XLSX.utils.json_to_sheet(sample, {
    header: ['วัตถุดิบ', 'จำนวน', 'หน่วย', 'ราคารวม'],
  });
  sheet['!cols'] = [{ wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'รับของ');
  XLSX.writeFile(wb, 'template-receive.xlsx');
}
