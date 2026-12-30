import { useMemo, useState } from 'react';
import { CloseIcon, PlusIcon, RefreshIcon, SearchIcon, UploadIcon } from '../../components/Icons';
import {
  ExcelImportModal,
  type ExcelColumn,
} from '../../components/ExcelImportModal/ExcelImportModal';
import {
  baseUnit,
  downloadIngredientsTemplate,
  downloadReceiptsTemplate,
  parseReceiptsSheet,
  type ReceiptRow,
  formatAmount,
  formatUnitCost,
  parseIngredientsSheet,
  pickDefaultIngredientSheet,
  switchUnit,
  toBaseAmount,
  toBaseCost,
  type ImportedIngredientRow,
} from '../../lib/excel';
import { Pagination } from '../../components/Pagination/Pagination';
import { isLowStock } from '../../lib/stock';
import { usePagination } from '../../lib/usePagination';
import type { Ingredient, MenuRecipe } from '../../types/recipe';
import { ReceiveModal } from './ReceiveModal';
import { ReceiptsModal } from './ReceiptsModal';

interface IngredientsTabProps {
  ingredients: Ingredient[];
  recipes: MenuRecipe[];
  onSaveIngredient: (ingredient: Ingredient, isNew: boolean) => Promise<void>;
  onDeleteIngredient: (ingredient: Ingredient) => Promise<void>;
  onReceiveIngredient: (
    ingredient: Ingredient,
    quantity: number,
    totalCost: number
  ) => Promise<void>;
  onReceiveMany: (rows: ReceiptRow[]) => Promise<void>;
  onImportIngredients: (items: ImportedIngredientRow[]) => Promise<void>;
  onRefresh: () => void;
}

const RECEIPT_EXCEL_COLUMNS: ExcelColumn<ReceiptRow>[] = [
  { key: 'name', label: 'วัตถุดิบ', render: (r) => r.name },
  {
    key: 'quantity',
    label: 'รับเพิ่ม',
    align: 'right',
    render: (r) => (r.quantity > 0 ? formatAmount(r.quantity, r.unit) : '—'),
  },
  {
    key: 'totalCost',
    label: 'ราคารวม',
    align: 'right',
    render: (r) => (r.totalCost >= 0 ? `฿${r.totalCost.toLocaleString()}` : '—'),
  },
];

const UNIT_OPTIONS = ['g', 'kg', 'ml', 'L', 'ชุด', 'ฟอง', 'ชิ้น'];

const INGREDIENT_EXCEL_COLUMNS: ExcelColumn<ImportedIngredientRow>[] = [
  { key: 'name', label: 'ชื่อวัตถุดิบ', render: (r) => r.name || '—' },
  { key: 'unit', label: 'หน่วย', align: 'center', render: (r) => r.unit },
  {
    key: 'unitCost',
    label: 'ต้นทุน / หน่วย',
    align: 'right',
    render: (r) => formatUnitCost(r.unitCost),
  },
  {
    key: 'stockQty',
    label: 'คงเหลือ',
    align: 'right',
    render: (r) =>
      r.stockQty !== undefined ? formatAmount(r.stockQty, r.unit) : 'คงเดิม',
  },
];

export function IngredientsTab({
  ingredients,
  recipes,
  onSaveIngredient,
  onDeleteIngredient,
  onReceiveIngredient,
  onReceiveMany,
  onImportIngredients,
  onRefresh,
}: IngredientsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  // null while closed. One adds to stock, the other rewrites the ingredient list.
  const [importMode, setImportMode] = useState<'receive' | 'ingredients' | null>(null);
  const [receiptsOpen, setReceiptsOpen] = useState(false);
  const [receiveTarget, setReceiveTarget] = useState<Ingredient | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Ingredient | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mode, setMode] = useState<'edit' | 'create'>('edit');
  const [selectedId, setSelectedId] = useState<string | null>(
    ingredients[0]?.id ?? null
  );
  const [name, setName] = useState(ingredients[0]?.name ?? '');
  const [unit, setUnit] = useState(ingredients[0]?.unit ?? 'g');
  const [unitCost, setUnitCost] = useState(
    ingredients[0] ? String(ingredients[0].unitCost) : '0.00'
  );
  const [stockQty, setStockQty] = useState(
    ingredients[0] ? String(ingredients[0].stockQty) : '0'
  );
  // Blank means no warning for this ingredient.
  const [minQty, setMinQty] = useState(String(ingredients[0]?.minQty ?? ''));
  const [error, setError] = useState<string | null>(null);
  const lowStock = ingredients.filter(isLowStock);

  const usageCountMap = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of recipes) {
      for (const item of r.items) {
        counts[item.ingredientId] = (counts[item.ingredientId] ?? 0) + 1;
      }
    }
    return counts;
  }, [recipes]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter((ing) => ing.name.toLowerCase().includes(q));
  }, [ingredients, searchQuery]);

  const { pageItems, setPage, footer } = usePagination(filtered);

  const editingIngredient = useMemo(
    () => ingredients.find((ing) => ing.id === selectedId) ?? null,
    [ingredients, selectedId]
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    if (selectedId === target.id) {
      setDrawerOpen(false);
      setSelectedId(null);
    }
    await onDeleteIngredient(target);
  };

  const handleOpenEdit = (ing: Ingredient) => {
    setMode('edit');
    setSelectedId(ing.id);
    setName(ing.name);
    setUnit(ing.unit);
    setUnitCost(String(ing.unitCost));
    setStockQty(String(ing.stockQty));
    setMinQty(String(ing.minQty ?? ''));
    setError(null);
    setDrawerOpen(true);
  };

  const handleCreateNew = () => {
    setMode('create');
    setSelectedId(null);
    setName('');
    setUnit('g');
    setUnitCost('0.10');
    setStockQty('1000');
    setMinQty('');
    setError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    const parsedCost = Number.parseFloat(unitCost);
    const parsedStock = Number.parseFloat(stockQty);

    if (!trimmed) {
      setError('กรุณากรอกชื่อวัตถุดิบ');
      return;
    }
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      setError('กรุณากรอกต้นทุนต่อหน่วยให้ถูกต้อง (ต้องไม่ติดลบ)');
      return;
    }
    if (Number.isNaN(parsedStock) || parsedStock < 0) {
      setError('กรุณากรอกจำนวนสต็อกให้ถูกต้อง (ต้องไม่ติดลบ)');
      return;
    }

    const parsedMin = minQty.trim() === '' ? null : Number(minQty);
    if (parsedMin !== null && (!Number.isFinite(parsedMin) || parsedMin < 0)) {
      setError('กรุณากรอกสต็อกขั้นต่ำให้ถูกต้อง (ต้องไม่ติดลบ หรือเว้นว่าง)');
      return;
    }

    const payload: Ingredient = {
      id: mode === 'edit' && selectedId ? selectedId : `ing-${Date.now()}`,
      name: trimmed,
      unit: baseUnit(unit).unit,
      unitCost: toBaseCost(parsedCost, unit),
      stockQty: toBaseAmount(parsedStock, unit),
      minQty: parsedMin === null ? null : toBaseAmount(parsedMin, unit),
      isActive: true,
    };

    try {
      await onSaveIngredient(payload, mode === 'create');
      setSelectedId(payload.id);
      // New ingredients are listed last; jump there so the user sees it.
      if (mode === 'create') setPage(Number.MAX_SAFE_INTEGER);
      setDrawerOpen(false);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกวัตถุดิบได้'
      );
    }
  };

  const importChoice = (
    <div className="import-choice" role="group" aria-label="ไฟล์นี้ใช้ทำอะไร">
      {(
        [
          ['receive', 'รับของเข้า (บวกสต็อกเพิ่ม)'],
          ['ingredients', 'เพิ่ม/แก้วัตถุดิบ (ตั้งสต็อกใหม่)'],
        ] as const
      ).map(([mode, label]) => (
        <button
          key={mode}
          type="button"
          className={`btn ${importMode === mode ? 'btn--primary' : 'btn--secondary'}`}
          aria-pressed={importMode === mode}
          onClick={() => setImportMode(mode)}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="ingredients-tab">
      <div className="action-row">
        <div className="action-row__left">
          <div className="search-box">
            <SearchIcon size={16} className="search-box__icon" />
            <input
              type="search"
              className="search-box__input"
              placeholder="ค้นหาวัตถุดิบ..."
              aria-label="ค้นหาวัตถุดิบ"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <span className="action-row__summary">
            ทั้งหมด {ingredients.length} วัตถุดิบ
          </span>
        </div>

        <div className="toolbar-actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onRefresh}
          >
            <RefreshIcon />
            <span>รีเฟรชสต็อก</span>
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setReceiptsOpen(true)}
          >
            <span>ประวัติรับของ</span>
          </button>
          <button
            type="button"
            className="btn btn--success"
            onClick={() => setImportMode('receive')}
          >
            <UploadIcon size={16} />
            <span>นำเข้า Excel</span>
          </button>
          <button type="button" className="btn btn--primary" onClick={handleCreateNew}>
            <PlusIcon size={16} />
            <span>เพิ่มวัตถุดิบ</span>
          </button>
        </div>
      </div>

      {lowStock.length > 0 && (
        <div className="low-stock-banner" role="status">
          <strong>วัตถุดิบใกล้หมด {lowStock.length} รายการ:</strong>{' '}
          {lowStock
            .map((ing) => `${ing.name} (เหลือ ${formatAmount(ing.stockQty, ing.unit)})`)
            .join(', ')}
        </div>
      )}

      <section className="card" aria-label="รายการวัตถุดิบทั้งหมด">
        <div className="categories-table-wrap">
          <table className="ingredients-master-table">
            <thead>
              <tr>
                <th>ชื่อวัตถุดิบ</th>
                <th>หน่วย</th>
                <th className="num-col">ต้นทุน / หน่วย</th>
                <th className="num-col">คงเหลือ</th>
                <th className="num-col">ขั้นต่ำ</th>
                <th className="num-col">ใช้ในสูตร</th>
                <th className="pcol-actions">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((ing) => {
                const isSelected = drawerOpen && ing.id === selectedId;
                const usedIn = usageCountMap[ing.id] ?? 0;
                return (
                  <tr
                    key={ing.id}
                    onClick={() => handleOpenEdit(ing)}
                    className={`categories-table__row ${
                      isSelected ? 'categories-table__row--selected' : ''
                    }`}
                  >
                    <td>
                      <span className="category-name">{ing.name}</span>
                    </td>
                    <td>
                      <span className="unit-pill">{ing.unit}</span>
                    </td>
                    <td className="num-col">
                      <span className="product-count">
                        {formatUnitCost(ing.unitCost)}
                      </span>
                    </td>
                    <td className="num-col">
                      {ing.stockQty <= 0 ? (
                        <span className="stock-badge stock-badge--empty">
                          หมด (0 {ing.unit})
                        </span>
                      ) : isLowStock(ing) ? (
                        <span className="stock-badge stock-badge--low">
                          ใกล้หมด ({formatAmount(ing.stockQty, ing.unit)})
                        </span>
                      ) : (
                        <span className="product-count">
                          {formatAmount(ing.stockQty, ing.unit)}
                        </span>
                      )}
                    </td>
                    <td className="num-col">
                      <span className="product-count">
                        {ing.minQty == null ? '—' : formatAmount(ing.minQty, ing.unit)}
                      </span>
                    </td>
                    <td className="num-col">
                      <span className="pill pill--tablet-show">
                        {usedIn} เมนู
                      </span>
                    </td>
                    <td
                      className="pcol-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="cell-actions">
                        <button
                          type="button"
                          className="action-btn action-btn--edit"
                          onClick={() => setReceiveTarget(ing)}
                        >
                          รับของ
                        </button>
                        <button
                          type="button"
                          className="action-btn action-btn--edit"
                          onClick={() => handleOpenEdit(ing)}
                        >
                          แก้ไข
                        </button>
                        <button
                          type="button"
                          className="action-btn action-btn--delete"
                          onClick={() => setDeleteTarget(ing)}
                        >
                          ลบ
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination {...footer} />
      </section>

      {drawerOpen && (
        <div
          className="drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ing-drawer-title"
          onClick={() => setDrawerOpen(false)}
        >
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-panel__header">
              <div>
                <h2 id="ing-drawer-title" className="drawer-panel__title">
                  {mode === 'edit' ? 'แก้ไขข้อมูลวัตถุดิบ' : 'เพิ่มวัตถุดิบใหม่'}
                </h2>
              </div>
              <button
                type="button"
                className="drawer-panel__close"
                aria-label="ปิดหน้าต่าง"
                onClick={() => setDrawerOpen(false)}
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <form
              className="drawer-panel__form"
              onSubmit={(e) => void handleSubmit(e)}
              noValidate
            >
              <div className="drawer-panel__body">
                <div className="form-field">
                  <label htmlFor="ing-name" className="form-field__label">
                    ชื่อวัตถุดิบ
                  </label>
                  <input
                    id="ing-name"
                    type="text"
                    className="form-field__input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="เช่น ชาผงไทยสูตรเข้มข้น"
                    required
                  />
                </div>

                <div className="form-row-2">
                  <div className="form-field">
                    <label htmlFor="ing-unit" className="form-field__label">
                      หน่วยนับ
                    </label>
                    <select
                      id="ing-unit"
                      className="form-field__input"
                      value={unit}
                      onChange={(e) => {
                        const next = e.target.value;
                        setUnitCost(switchUnit(unitCost, unit, next, 'cost'));
                        setStockQty(switchUnit(stockQty, unit, next, 'amount'));
                        setMinQty(switchUnit(minQty, unit, next, 'amount'));
                        setUnit(next);
                      }}
                    >
                      {!UNIT_OPTIONS.includes(unit) && unit && (
                        <option value={unit}>{unit}</option>
                      )}
                      {UNIT_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="ing-cost" className="form-field__label">
                      ต้นทุน / {unit} (บาท)
                    </label>
                    <input
                      id="ing-cost"
                      type="number"
                      step="any"
                      min="0"
                      className="form-field__input"
                      value={unitCost}
                      onChange={(e) => setUnitCost(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="ing-stock" className="form-field__label">
                    จำนวนสต็อกตั้งต้น ({unit})
                  </label>
                  <input
                    id="ing-stock"
                    type="number"
                    step="any"
                    min="0"
                    className="form-field__input"
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                  />
                  {baseUnit(unit).factor > 1 && (
                    <p className="form-field__hint">
                      ระบบเก็บเป็น {baseUnit(unit).unit} (1 {unit} ={' '}
                      {baseUnit(unit).factor.toLocaleString()} {baseUnit(unit).unit})
                    </p>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="ing-min" className="form-field__label">
                    สต็อกขั้นต่ำ ({unit})
                  </label>
                  <input
                    id="ing-min"
                    type="number"
                    step="any"
                    min="0"
                    className="form-field__input"
                    value={minQty}
                    onChange={(e) => setMinQty(e.target.value)}
                    placeholder="เว้นว่าง = ไม่เตือน"
                  />
                  <p className="form-field__hint">
                    เตือนเมื่อคงเหลือเท่ากับหรือต่ำกว่าค่านี้
                  </p>
                </div>

                {error && (
                  <p className="form-card__error" role="alert">
                    {error}
                  </p>
                )}
              </div>

              <div className="drawer-panel__footer drawer-panel__footer--split">
                {mode === 'edit' && editingIngredient ? (
                  <button
                    type="button"
                    className="btn-inline btn-inline--danger"
                    onClick={() => setDeleteTarget(editingIngredient)}
                  >
                    ลบวัตถุดิบนี้
                  </button>
                ) : (
                  <span />
                )}
                <div className="drawer-footer-right">
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setDrawerOpen(false)}
                  >
                    ยกเลิก
                  </button>
                  <button type="submit" className="btn btn--success">
                    บันทึก
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-ingredient-title"
        >
          <div className="modal-card">
            <h3 id="delete-ingredient-title" className="modal-card__title">
              ยืนยันการลบวัตถุดิบ
            </h3>
            <p className="modal-card__desc">
              ต้องการลบวัตถุดิบ <strong>“{deleteTarget.name}”</strong>{' '}
              {(usageCountMap[deleteTarget.id] ?? 0) > 0
                ? `(กำลังใช้อยู่ในสูตรอาหาร ${usageCountMap[deleteTarget.id]} เมนู และจะถูกนำออกจากสูตรเหล่านั้นด้วย)`
                : ''}
              ใช่หรือไม่?
            </p>
            <div className="modal-card__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setDeleteTarget(null)}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => void handleConfirmDelete()}
              >
                ลบวัตถุดิบ
              </button>
            </div>
          </div>
        </div>
      )}
      {receiveTarget && (
        <ReceiveModal
          ingredient={receiveTarget}
          onReceive={(quantity, totalCost) =>
            onReceiveIngredient(receiveTarget, quantity, totalCost)
          }
          onClose={() => setReceiveTarget(null)}
        />
      )}
      {receiptsOpen && <ReceiptsModal onClose={() => setReceiptsOpen(false)} />}
      {importMode === 'receive' && (
        <ExcelImportModal
          key="receive"
          isOpen
          title="นำเข้าจาก Excel"
          intro={importChoice}
          columns={RECEIPT_EXCEL_COLUMNS}
          pickDefaultSheet={(names) => names.find((n) => n.includes('รับ')) ?? names[0]}
          parseSheet={(workbook, sheet) => parseReceiptsSheet(workbook, sheet, ingredients)}
          onDownloadTemplate={() => downloadReceiptsTemplate(ingredients)}
          onImport={onReceiveMany}
          onClose={() => setImportMode(null)}
          requireAll
        />
      )}
      {importMode === 'ingredients' && (
        <ExcelImportModal
          key="ingredients"
          isOpen
          title="นำเข้าจาก Excel"
          intro={importChoice}
          columns={INGREDIENT_EXCEL_COLUMNS}
          pickDefaultSheet={pickDefaultIngredientSheet}
          parseSheet={parseIngredientsSheet}
          onDownloadTemplate={downloadIngredientsTemplate}
          onImport={onImportIngredients}
          onClose={() => setImportMode(null)}
        />
      )}
    </div>
  );
}
