import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CloseIcon,
  PlusIcon,
  SearchIcon,
  UploadIcon,
} from '../../components/Icons';
import {
  ExcelImportModal,
  type ExcelColumn,
} from '../../components/ExcelImportModal/ExcelImportModal';
import {
  downloadRecipesTemplate,
  formatUnitCost,
  parseRecipesSheet,
  pickDefaultRecipeSheet,
  type ImportedRecipeRow,
} from '../../lib/excel';
import type { Ingredient, MenuRecipe, RecipeItem } from '../../types/recipe';

interface RecipesTabProps {
  recipes: MenuRecipe[];
  ingredients: Ingredient[];
  selectedRecipeId: string;
  onSelectRecipeId: (id: string) => void;
  onSaveRecipeItems: (recipeId: string, items: RecipeItem[]) => void;
  onImportRecipes: (items: ImportedRecipeRow[]) => Promise<void>;
}

const RECIPE_EXCEL_COLUMNS: ExcelColumn<ImportedRecipeRow>[] = [
  { key: 'productName', label: 'ชื่อเมนู', render: (r) => r.productName },
  {
    key: 'count',
    label: 'จำนวนวัตถุดิบ',
    align: 'center',
    render: (r) => `${r.ingredients.length} รายการ`,
  },
  {
    key: 'preview',
    label: 'ตัวอย่างส่วนผสม',
    render: (r) =>
      r.ingredients
        .slice(0, 3)
        .map((i) => `${i.name} ${i.quantity}${i.unit ? ` ${i.unit}` : ''}`)
        .join(', ') + (r.ingredients.length > 3 ? ' ...' : ''),
  },
];

export function RecipesTab({
  recipes,
  ingredients,
  selectedRecipeId,
  onSelectRecipeId,
  onSaveRecipeItems,
  onImportRecipes,
}: RecipesTabProps) {
  const [menuSearch, setMenuSearch] = useState('');
  const [ingSearch, setIngSearch] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const activeRecipe =
    recipes.find((r) => r.id === selectedRecipeId) ?? recipes[0];

  const [draftItems, setDraftItems] = useState<RecipeItem[]>(
    () => activeRecipe?.items ?? []
  );
  const [draftForId, setDraftForId] = useState<string>(activeRecipe?.id ?? '');
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const ingSearchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    ingSearchInputRef.current?.focus();
    const handleOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
        setIngSearch('');
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerOpen(false);
        setIngSearch('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [pickerOpen]);

  // Sync draft when user switches selected recipe
  if (activeRecipe && draftForId !== activeRecipe.id) {
    setDraftForId(activeRecipe.id);
    setDraftItems(activeRecipe.items);
    setPickerOpen(false);
  }

  const ingredientMap = useMemo(() => {
    const map: Record<string, Ingredient> = {};
    for (const ing of ingredients) {
      map[ing.id] = ing;
    }
    return map;
  }, [ingredients]);

  const filteredMenus = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter(
      (r) =>
        r.name.toLowerCase().includes(q) || r.sku.toLowerCase().includes(q)
    );
  }, [recipes, menuSearch]);

  const totalCost = useMemo(
    () =>
      draftItems.reduce((sum, item) => {
        const ing = ingredientMap[item.ingredientId];
        if (!ing) return sum;
        return sum + ing.unitCost * item.quantity;
      }, 0),
    [draftItems, ingredientMap]
  );

  const grossProfit = activeRecipe ? activeRecipe.sellingPrice - totalCost : 0;
  const marginPercent =
    activeRecipe && activeRecipe.sellingPrice > 0
      ? (grossProfit / activeRecipe.sellingPrice) * 100
      : 0;

  const availableToAdd = useMemo(() => {
    const usedIds = new Set(draftItems.map((i) => i.ingredientId));
    const q = ingSearch.trim().toLowerCase();
    return ingredients.filter(
      (ing) =>
        !usedIds.has(ing.id) &&
        (!q || ing.name.toLowerCase().includes(q))
    );
  }, [ingredients, draftItems, ingSearch]);

  const handleQuantityChange = (ingredientId: string, rawValue: string) => {
    const num = Number.parseFloat(rawValue);
    setDraftItems((prev) =>
      prev.map((item) =>
        item.ingredientId === ingredientId
          ? { ...item, quantity: Number.isNaN(num) || num < 0 ? 0 : num }
          : item
      )
    );
  };

  const handleAddIngredient = (ingredientId: string) => {
    setDraftItems((prev) => [...prev, { ingredientId, quantity: 10 }]);
    setPickerOpen(false);
    setIngSearch('');
  };

  const handleRemoveIngredient = (ingredientId: string) => {
    setDraftItems((prev) =>
      prev.filter((item) => item.ingredientId !== ingredientId)
    );
  };

  if (!activeRecipe) return null;

  return (
    <div className="recipes-tab-wrap">
      <div className="recipes-toolbar">
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => setImportOpen(true)}
        >
          <UploadIcon size={16} />
          <span>นำเข้าสูตร Excel</span>
        </button>
      </div>

      <div className="recipes-layout">
      {/* Left Menu Selector Card */}
      <aside className="card menu-selector-card" aria-label="เลือกเมนูเพื่อจัดการสูตร">
        <div className="menu-selector-card__body">
          <h2 className="menu-selector-card__title">เลือกเมนูเพื่อจัดการสูตร</h2>

          <div className="search-box menu-search-box">
            <SearchIcon size={14} className="search-box__icon" />
            <input
              type="search"
              className="search-box__input"
              placeholder="ค้นหาเมนู..."
              aria-label="ค้นหาเมนูสำหรับจัดการสูตร"
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
            />
          </div>

          <div className="menu-list" role="listbox" aria-label="รายการเมนู">
            {filteredMenus.map((menu) => {
              const isSelected = menu.id === activeRecipe.id;
              const ingCount = isSelected ? draftItems.length : menu.items.length;
              return (
                <button
                  key={menu.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`menu-item-card ${
                    isSelected ? 'menu-item-card--selected' : ''
                  }`}
                  onClick={() => onSelectRecipeId(menu.id)}
                >
                  <div className="menu-item-card__info">
                    <span className="menu-item-card__name">{menu.name}</span>
                  </div>
                  <span
                    className={`menu-item-card__count ${
                      isSelected ? 'menu-item-card__count--selected' : ''
                    }`}
                  >
                    {ingCount} วัตถุดิบ
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="menu-selector-card__footer">
          {(() => {
            const linkedCount = recipes.filter((r) => r.items.length > 0).length;
            const total = recipes.length;
            const pct = total > 0 ? Math.round((linkedCount / total) * 100) : 0;
            return (
              <>
                <span className="progress-label">
                  ผูกสูตรแล้ว {linkedCount} / {total} เมนู ({pct}%)
                </span>
                <div className="progress-track" aria-hidden="true">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </>
            );
          })()}
        </div>
      </aside>

      {/* Right Recipe Editor Card */}
      <section className="card recipe-editor-card" aria-label="รายละเอียดสูตรอาหาร">
        <div className="recipe-editor__header">
          <div className="recipe-editor__title-group">
            <h2 className="recipe-editor__title">
              สูตร: {activeRecipe.name} — ขาย ฿{activeRecipe.sellingPrice.toFixed(2)}
            </h2>
          </div>
          <span className="pill pill--status-active">
            <span className="pill__dot" aria-hidden="true" />
            <span>กำลังใช้งาน</span>
          </span>
        </div>

        <div className="recipe-kpi-grid">
          <div className="recipe-kpi-box">
            <span className="recipe-kpi-box__label">
              ต้นทุนวัตถุดิบ / {activeRecipe.unitLabel}
            </span>
            <strong className="recipe-kpi-box__value">
              ฿{totalCost.toFixed(2)}
            </strong>
          </div>

          <div className="recipe-kpi-box">
            <span className="recipe-kpi-box__label">
              กำไรขั้นต้น / {activeRecipe.unitLabel}
            </span>
            <strong className="recipe-kpi-box__value recipe-kpi-box__value--success">
              ฿{grossProfit.toFixed(2)}
            </strong>
          </div>

          <div className="recipe-kpi-box recipe-kpi-box--highlight">
            <span className="recipe-kpi-box__label recipe-kpi-box__label--success">
              อัตรากำไรขั้นต้น (Margin)
            </span>
            <strong className="recipe-kpi-box__value recipe-kpi-box__value--success">
              {marginPercent.toFixed(1)}%
            </strong>
          </div>
        </div>

        <div className="categories-table-wrap">
          <table className="recipe-table">
            <thead>
              <tr>
                <th>วัตถุดิบ</th>
                <th className="rcol-qty">ปริมาณที่ใช้ต่อ{activeRecipe.unitLabel}</th>
                <th className="rcol-unit">หน่วย</th>
                <th className="rcol-unit-cost">ต้นทุน/หน่วย</th>
                <th className="rcol-total">รวมต้นทุน</th>
              </tr>
            </thead>
            <tbody>
              {draftItems.map((item) => {
                const ing = ingredientMap[item.ingredientId];
                if (!ing) return null;
                const lineCost = ing.unitCost * item.quantity;
                return (
                  <tr key={item.ingredientId} className="recipe-table__row">
                    <td>
                      <div className="recipe-ing-name-cell">
                        <span className="category-name">{ing.name}</span>
                        <button
                          type="button"
                          className="recipe-remove-btn"
                          aria-label={`นำ ${ing.name} ออกจากสูตร`}
                          title="นำออกจากสูตร"
                          onClick={() => handleRemoveIngredient(item.ingredientId)}
                        >
                          <CloseIcon size={12} />
                        </button>
                      </div>
                    </td>
                    <td className="rcol-qty">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        className="qty-input"
                        aria-label={`ปริมาณ ${ing.name}`}
                        value={item.quantity}
                        onChange={(e) =>
                          handleQuantityChange(item.ingredientId, e.target.value)
                        }
                      />
                    </td>
                    <td className="rcol-unit">{ing.unit}</td>
                    <td className="rcol-unit-cost">{formatUnitCost(ing.unitCost)}</td>
                    <td className="rcol-total">฿{lineCost.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="recipe-add-bar">
          <div className="recipe-add-bar__left" ref={pickerRef}>
            <button
              type="button"
              className="btn-add-ing"
              aria-expanded={pickerOpen}
              onClick={() => {
                setPickerOpen((prev) => !prev);
                setIngSearch('');
              }}
            >
              <PlusIcon size={14} />
              <span>เพิ่มวัตถุดิบในสูตร</span>
            </button>

            {pickerOpen && (
              <div className="ing-picker">
                <div className="ing-picker__search-wrap">
                  <SearchIcon size={14} className="ing-picker__search-icon" />
                  <input
                    ref={ingSearchInputRef}
                    type="search"
                    className="ing-picker__search"
                    placeholder="ค้นหาวัตถุดิบ..."
                    aria-label="ค้นหาวัตถุดิบที่จะเพิ่มในสูตร"
                    value={ingSearch}
                    onChange={(e) => setIngSearch(e.target.value)}
                  />
                </div>
                <div className="ing-picker__list">
                  {availableToAdd.length === 0 ? (
                    <span className="ing-picker__empty">
                      {ingSearch.trim()
                        ? 'ไม่พบวัตถุดิบที่ค้นหา'
                        : 'เพิ่มวัตถุดิบที่มีทั้งหมดแล้ว'}
                    </span>
                  ) : (
                    availableToAdd.map((ing) => (
                      <button
                        key={ing.id}
                        type="button"
                        className="ing-picker__item"
                        onClick={() => handleAddIngredient(ing.id)}
                      >
                        <span>{ing.name}</span>
                        <span className="ing-picker__meta">
                          {formatUnitCost(ing.unitCost)}/{ing.unit}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <strong className="recipe-total-summary">
            รวมต้นทุนต่อ{activeRecipe.unitLabel}: ฿{totalCost.toFixed(2)}
          </strong>
        </div>

        <div className="recipe-editor__footer">
          <div className="recipe-editor__actions">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setDraftItems(activeRecipe.items)}
            >
              ยกเลิก
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => onSaveRecipeItems(activeRecipe.id, draftItems)}
            >
              บันทึกสูตรอาหาร
            </button>
          </div>
        </div>
      </section>
      </div>

      <ExcelImportModal
        isOpen={importOpen}
        title="นำเข้าสูตรอาหารจาก Excel"
        columns={RECIPE_EXCEL_COLUMNS}
        pickDefaultSheet={pickDefaultRecipeSheet}
        parseSheet={parseRecipesSheet}
        onDownloadTemplate={downloadRecipesTemplate}
        onImport={onImportRecipes}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
}
