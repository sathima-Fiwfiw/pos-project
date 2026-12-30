import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import {
  formatAmount,
  parseReceiptsSheet,
  formatUnitCost,
  switchUnit,
  parseIngredientsSheet,
  parseProductsSheet,
  parseRecipesSheet,
  pickDefaultIngredientSheet,
  pickDefaultProductSheet,
  pickDefaultRecipeSheet,
} from '../src/lib/excel.ts';

function makeWorkbook(sheets) {
  const wb = XLSX.utils.book_new();
  for (const [name, matrix] of Object.entries(sheets)) {
    const ws = XLSX.utils.aoa_to_sheet(matrix);
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  return wb;
}

test('default sheet pickers skip instruction tabs and select matching sheets', () => {
  const names = [
    '📘 วิธีใช้ & สูตร Excel',
    'Mellow | ราคาวัตถุดิบ',
    'Mellow | สูตรอาหาร',
    'Mellow | สรุปต้นทุน-กำไร',
  ];
  assert.equal(pickDefaultIngredientSheet(names), 'Mellow | ราคาวัตถุดิบ');
  assert.equal(pickDefaultProductSheet(names), 'Mellow | สรุปต้นทุน-กำไร');
  assert.equal(pickDefaultRecipeSheet(names), 'Mellow | สูตรอาหาร');
});

test('parseProductsSheet handles price overrides, unpriced items, discontinued skips, and duplicate versions', () => {
  const wb = makeWorkbook({
    'Mellow | สรุปต้นทุน-กำไร': [
      [
        'ลำดับ',
        'หมวดหมู่',
        'ชื่อเมนู',
        'เวอร์ชัน',
        'สถานะ',
        'ราคาขาย รวม VAT\n(ที่ใช้คำนวณ)',
        'ปรับราคาขายที่นี่\n(รวม VAT)',
      ],
      [1, 'อาหารจานเดียว', 'ข้าวผัดไก่ / หมู', 'ไก่', 'ใช้งาน', 89, ''],
      [2, 'อาหารจานเดียว', 'ข้าวผัดไก่ / หมู', 'หมู', 'ใช้งาน', 89, 95],
      [3, 'อาหารจานเดียว', 'เมนูยกเลิก', '', 'ไม่มีเมนูนี้ในร้าน', 50, ''],
      [4, 'เซ็ต', 'ชุดปาร์ตี้', '', 'ยังไม่เปิดขาย', '', ''],
      [5, 'เซ็ต', 'ข้าวผัดหมู', '', 'ใช้งาน', '', ''],
      ['รวม / เฉลี่ยทั้งหมด', '', '', '', '', 77, ''],
    ],
  });

  const rows = parseProductsSheet(wb, 'Mellow | สรุปต้นทุน-กำไร');
  assert.equal(rows.length, 4);
  assert.deepEqual(rows[0].data, {
    name: 'ข้าวผัดไก่ / หมู (ไก่)',
    sku: undefined,
    category: 'อาหารจานเดียว',
    price: 89,
    isAvailable: true,
  });
  assert.deepEqual(rows[1].data, {
    name: 'ข้าวผัดไก่ / หมู (หมู)',
    sku: undefined,
    category: 'อาหารจานเดียว',
    price: 95,
    isAvailable: true,
  });
  assert.equal(rows[2].data.name, 'ชุดปาร์ตี้');
  assert.equal(rows[2].data.price, undefined);
  assert.equal(rows[2].data.isAvailable, false);
  assert.match(rows[2].note ?? '', /ยังไม่ระบุราคา/);
  assert.equal(rows[3].data.name, 'ข้าวผัดหมู');
  assert.equal(rows[3].data.price, undefined);
  assert.equal(rows[3].data.isAvailable, undefined);
});

test('parseProductsSheet disambiguates retail items by selling unit and inherits section headers', () => {
  const wb = makeWorkbook({
    'ก๋วยเตี๋ยว | สินค้าสำเร็จรูป': [
      ['สินค้าสำเร็จรูป (ซื้อมาขายไป)'],
      ['หมวดหมู่', 'รายการสินค้า', 'หน่วยขาย', 'ราคาขาย (รวม VAT)'],
      ['▌ กลุ่มเครื่องดื่ม', '', '', ''],
      ['', 'น้ำอัดลม', 'ขวด', 20],
      ['', 'น้ำอัดลม', 'กระป๋อง', 25],
    ],
  });

  const rows = parseProductsSheet(wb, 'ก๋วยเตี๋ยว | สินค้าสำเร็จรูป');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].data.name, 'น้ำอัดลม (ขวด)');
  assert.equal(rows[0].data.category, 'กลุ่มเครื่องดื่ม');
  assert.equal(rows[1].data.name, 'น้ำอัดลม (กระป๋อง)');
  assert.equal(rows[1].data.price, 25);
});

test('parseIngredientsSheet normalizes Thai units, disambiguates duplicate names, and skips footers', () => {
  const wb = makeWorkbook({
    'Mellow | ราคาวัตถุดิบ': [
      ['ชื่อวัตถุดิบ / เครื่องปรุง', 'หน่วยที่ใช้ในสูตร', 'ราคาต่อหน่วย ก่อน VAT\n(บาท) [สูตร]'],
      ['ข้าวสวย', 'กรัม', 0.055],
      ['ข้าวสวย', 'ถ้วย (300 กรัม)', 12],
      ['นมข้นจืด', 'มล.', 0.0825],
      ['แก้ได้เฉพาะช่องสีเหลืองเท่านั้น', '', ''],
    ],
  });

  const rows = parseIngredientsSheet(wb, 'Mellow | ราคาวัตถุดิบ');
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0].data, {
    name: 'ข้าวสวย (g)',
    unit: 'g',
    unitCost: 0.055,
    stockQty: undefined,
  });
  assert.deepEqual(rows[1].data, {
    name: 'ข้าวสวย (ถ้วย (300 กรัม))',
    unit: 'ถ้วย (300 กรัม)',
    unitCost: 12,
    stockQty: undefined,
  });
  assert.deepEqual(rows[2].data, {
    name: 'นมข้นจืด',
    unit: 'ml',
    unitCost: 0.0825,
    stockQty: undefined,
  });
});

test('parseRecipesSheet extracts horizontal ingredient & seasoning triplets and tall template rows', () => {
  const wb = makeWorkbook({
    'Mellow | สูตรอาหาร': [
      ['ข้อมูลเมนู', '', '', '■ วัตถุดิบหลัก', '', '', '■ เครื่องปรุง', '', '', ''],
      [
        'หมวดหมู่',
        'ชื่อเมนู (ตามป้ายเมนูร้าน)',
        'เวอร์ชัน / วัตถุดิบหลัก',
        'วัตถุดิบ 1',
        'ปริมาณ',
        'หน่วย',
        'เครื่องปรุง 1',
        'ปริมาณ',
        'หน่วย',
        'สถานะเมนู',
      ],
      ['อาหารจานเดียว', 'ข้าวผัดไก่ / หมู', 'ไก่', 'ข้าวสวย', 200, 'กรัม', 'ซีอิ๊วขาว', 2.5, 'กรัม', 'ใช้งาน'],
      ['อาหารจานเดียว', 'ข้าวผัดไก่ / หมู', 'หมู', 'ข้าวสวย', 200, 'กรัม', 'ซีอิ๊วขาว', 3, 'กรัม', 'ใช้งาน'],
      ['อาหารจานเดียว', 'เมนูยกเลิก', '', 'ข้าวสวย', 100, 'กรัม', '', '', '', 'ไม่มีเมนูนี้ในร้าน'],
    ],
    'template-recipes': [
      ['ชื่อเมนู', 'ชื่อวัตถุดิบ', 'ปริมาณ', 'หน่วย'],
      ['ชาไทยเย็น', 'ชาผงไทย', 15, 'กรัม'],
      ['ชาไทยเย็น', 'นมข้นหวาน', 30, 'มล.'],
    ],
  });

  const wide = parseRecipesSheet(wb, 'Mellow | สูตรอาหาร');
  assert.equal(wide.length, 2);
  assert.equal(wide[0].data.productName, 'ข้าวผัดไก่ / หมู (ไก่)');
  assert.deepEqual(wide[0].data.ingredients, [
    { name: 'ข้าวสวย', quantity: 200, unit: 'g' },
    { name: 'ซีอิ๊วขาว', quantity: 2.5, unit: 'g' },
  ]);
  assert.equal(wide[1].data.productName, 'ข้าวผัดไก่ / หมู (หมู)');

  const tall = parseRecipesSheet(wb, 'template-recipes');
  assert.equal(tall.length, 1);
  assert.equal(tall[0].data.productName, 'ชาไทยเย็น');
  assert.deepEqual(tall[0].data.ingredients, [
    { name: 'ชาผงไทย', quantity: 15, unit: 'g' },
    { name: 'นมข้นหวาน', quantity: 30, unit: 'ml' },
  ]);
});

test('formatUnitCost keeps 4 decimals for sub-baht positive costs and 2 decimals otherwise', () => {
  assert.equal(formatUnitCost(0), '฿0.00');
  assert.equal(formatUnitCost(0.055), '฿0.0550');
  assert.equal(formatUnitCost(0.0028), '฿0.0028');
  assert.equal(formatUnitCost(12.5), '฿12.50');
});

test('kg and L in files are stored as g and ml', () => {
  const wb = makeWorkbook({
    ราคา: [
      ['ชื่อวัตถุดิบ', 'หน่วย', 'ต้นทุน/หน่วย', 'คงเหลือ'],
      ['หมูแดง', 'กิโลกรัม', 150, 2.5],
      ['น้ำซุป', 'L', 12, 3],
    ],
    สูตร: [
      ['ชื่อเมนู', 'ชื่อวัตถุดิบ', 'ปริมาณ', 'หน่วย'],
      ['บะหมี่หมูแดง', 'หมูแดง', 0.08, 'kg'],
    ],
  });
  const [pork, soup] = parseIngredientsSheet(wb, 'ราคา').map((row) => row.data);
  assert.deepEqual([pork.unit, pork.unitCost, pork.stockQty], ['g', 0.15, 2500]);
  assert.deepEqual([soup.unit, soup.unitCost, soup.stockQty], ['ml', 0.012, 3000]);
  const [recipe] = parseRecipesSheet(wb, 'สูตร').map((row) => row.data);
  assert.deepEqual(recipe.ingredients, [{ name: 'หมูแดง', quantity: 80, unit: 'g' }]);
});

test('switching unit keeps the same quantity, and large stock reads in kg', () => {
  assert.equal(switchUnit('2500', 'g', 'kg', 'amount'), '2.5');
  assert.equal(switchUnit('0.15', 'g', 'kg', 'cost'), '150');
  assert.equal(switchUnit('5', 'g', 'ฟอง', 'amount'), '5');
  assert.equal(formatAmount(2500, 'g'), '2.5 kg');
  assert.equal(formatAmount(800, 'ml'), '800 ml');
});

test('reads a delivery sheet, converting units and naming bad rows', () => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      ['วัตถุดิบ', 'จำนวน', 'หน่วย', 'ราคารวม'],
      ['หมู', 5, 'kg', 750],
      ['หมู', 1, 'ml', 10],
      ['ไม่มี', 1, '', 10],
    ]),
    'รับของ'
  );
  const rows = parseReceiptsSheet(workbook, 'รับของ', [{ id: 'p', name: 'หมู', unit: 'g' }]);
  assert.deepEqual(rows[0].data, {
    ingredientId: 'p',
    name: 'หมู',
    quantity: 5000,
    unit: 'g',
    totalCost: 750,
  });
  assert.equal(rows[0].error, undefined);
  assert.ok(rows[1].error && rows[2].error);
});

