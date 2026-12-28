import type { Category } from '../../types/category';

interface TabletPreviewCardProps {
  categories: Category[];
  selectedId: string | null;
  onSelectPreview: (category: Category) => void;
}

export function TabletPreviewCard({
  categories,
  selectedId,
  onSelectPreview,
}: TabletPreviewCardProps) {
  const visibleCategories = categories.filter((c) => c.showOnTablet);
  const hiddenCategories = categories.filter((c) => !c.showOnTablet);

  const activePreviewId =
    visibleCategories.find((c) => c.id === selectedId)?.id ??
    visibleCategories[0]?.id ??
    null;

  return (
    <section
      className="preview-strip"
      aria-label="ตัวอย่างแถบหมวดหมู่บนหน้าขาย Tablet POS"
    >
      <div className="preview-strip__header">
        <h2 className="preview-strip__title">ตัวอย่างแถบเมนูบน Tablet POS</h2>
        <span className="preview-strip__hint">ลากแถวด้านบนเพื่อเปลี่ยนลำดับ</span>
      </div>

      <div className="preview-bar" role="tablist" aria-label="ตัวอย่างแท็บหมวดหมู่ Tablet POS">
        {visibleCategories.length === 0 ? (
          <span className="preview-bar__empty">
            ยังไม่มีหมวดหมู่ที่เปิดแสดงบน Tablet POS
          </span>
        ) : (
          visibleCategories.map((category) => {
            const isActive = category.id === activePreviewId;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`preview-tab ${isActive ? 'preview-tab--active' : ''}`}
                style={
                  isActive
                    ? {
                        backgroundColor: category.badgeColor,
                        borderColor: category.badgeColor,
                      }
                    : undefined
                }
                onClick={() => onSelectPreview(category)}
              >
                {category.name}
              </button>
            );
          })
        )}

        {hiddenCategories.map((hidden) => (
          <span key={hidden.id} className="preview-hidden-note">
            {hidden.name} (ซ่อน)
          </span>
        ))}
      </div>
    </section>
  );
}
