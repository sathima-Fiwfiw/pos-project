import { CloseIcon } from '../../components/Icons';
import { BADGE_COLORS } from '../../types/category';
import type { Category, CategoryFormValues } from '../../types/category';

interface CategoryFormCardProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  editingCategory: Category | null;
  values: CategoryFormValues;
  errorMessage: string | null;
  onChange: (patch: Partial<CategoryFormValues>) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}

export function CategoryFormCard({
  isOpen,
  mode,
  editingCategory,
  values,
  errorMessage,
  onChange,
  onClose,
  onSubmit,
}: CategoryFormCardProps) {
  if (!isOpen) return null;

  const title =
    mode === 'edit' && editingCategory
      ? `แก้ไขหมวดหมู่`
      : 'เพิ่มหมวดหมู่ใหม่';

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-drawer-title"
      onClick={onClose}
    >
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-panel__header">
          <div>
            <h2 id="category-drawer-title" className="drawer-panel__title">
              {title}
            </h2>
          </div>
          <button
            type="button"
            className="drawer-panel__close"
            aria-label="ปิดหน้าต่าง"
            onClick={onClose}
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <form className="drawer-panel__form" onSubmit={onSubmit} noValidate>
          <div className="drawer-panel__body">
            <div className="form-field">
              <label htmlFor="category-name-input" className="form-field__label">
                ชื่อหมวดหมู่
              </label>
              <input
                id="category-name-input"
                type="text"
                className="form-field__input"
                placeholder="เช่น เครื่องดื่ม, อาหารจานเดียว"
                value={values.name}
                onChange={(e) => onChange({ name: e.target.value })}
                maxLength={60}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="category-order-input" className="form-field__label">
                ลำดับการแสดงผล
              </label>
              <input
                id="category-order-input"
                type="number"
                min={1}
                max={99}
                className="form-field__input"
                value={values.displayOrder}
                onChange={(e) => onChange({ displayOrder: e.target.value })}
              />
            </div>

            <div className="form-field">
              <span className="form-field__label" id="badge-color-label">
                สีป้ายกำกับ
              </span>
              <div
                className="swatch-row"
                role="radiogroup"
                aria-labelledby="badge-color-label"
              >
                {BADGE_COLORS.map((color) => {
                  const isSelected =
                    values.badgeColor.toUpperCase() === color.hex.toUpperCase();
                  return (
                    <button
                      key={color.hex}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={color.label}
                      className={`swatch-btn ${isSelected ? 'swatch-btn--active' : ''}`}
                      style={{ backgroundColor: color.hex }}
                      onClick={() => onChange({ badgeColor: color.hex })}
                    />
                  );
                })}
                <input
                  type="color"
                  className="swatch-custom"
                  aria-label="เลือกสีเอง"
                  title="เลือกสีเอง"
                  value={values.badgeColor.toLowerCase()}
                  onChange={(e) =>
                    onChange({ badgeColor: e.target.value.toUpperCase() })
                  }
                />
              </div>
            </div>

            <div className="toggle-card">
              <div className="toggle-card__text">
                <span className="toggle-card__title" id="tablet-toggle-label">
                  แสดงบนหน้าขาย Tablet POS
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={values.showOnTablet}
                aria-labelledby="tablet-toggle-label"
                className={`toggle-switch ${
                  values.showOnTablet ? 'toggle-switch--on' : ''
                }`}
                onClick={() => onChange({ showOnTablet: !values.showOnTablet })}
              >
                <span className="toggle-switch__knob" />
              </button>
            </div>

            <div className="toggle-card">
              <div className="toggle-card__text">
                <span className="toggle-card__title" id="kitchen-toggle-label">
                  ส่งเข้าจอครัว
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={values.toKitchen}
                aria-labelledby="kitchen-toggle-label"
                className={`toggle-switch ${values.toKitchen ? 'toggle-switch--on' : ''}`}
                onClick={() => onChange({ toKitchen: !values.toKitchen })}
              >
                <span className="toggle-switch__knob" />
              </button>
            </div>

            {errorMessage && (
              <p className="form-card__error" role="alert">
                {errorMessage}
              </p>
            )}
          </div>

          <div className="drawer-panel__footer">
            <button type="button" className="btn btn--secondary" onClick={onClose}>
              ยกเลิก
            </button>
            <button type="submit" className="btn btn--success">
              บันทึก
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
