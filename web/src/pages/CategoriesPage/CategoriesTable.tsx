import { useState } from 'react';
import { DragGripIcon } from '../../components/Icons';
import type { Category } from '../../types/category';

interface CategoriesTableProps {
  categories: Category[];
  totalCount: number;
  selectedId: string | null;
  canReorder: boolean;
  onEdit: (category: Category) => void;
  onDeleteRequest: (category: Category) => void;
  onReorder: (sourceId: string, targetId: string) => void;
}

export function CategoriesTable({
  categories,
  selectedId,
  canReorder,
  onEdit,
  onDeleteRequest,
  onReorder,
}: CategoriesTableProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const handleDragStart = (id: string) => {
    if (!canReorder) return;
    setDraggedId(id);
  };

  const handleDragOver = (event: React.DragEvent, id: string) => {
    if (!canReorder || !draggedId || draggedId === id) return;
    event.preventDefault();
    setDragOverId(id);
  };

  const handleDrop = (event: React.DragEvent, targetId: string) => {
    event.preventDefault();
    if (draggedId && draggedId !== targetId) {
      onReorder(draggedId, targetId);
    }
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverId(null);
  };

  return (
    <section className="card categories-table-card" aria-label="รายการหมวดหมู่สินค้า">
      <div className="categories-table-wrap">
        <table className="categories-table">
          <thead>
            <tr>
              <th className="col-order">ลำดับ</th>
              <th className="col-name">ชื่อหมวดหมู่</th>
              <th className="col-count">สินค้า</th>
              <th className="col-status">สถานะ</th>
              <th className="col-actions" aria-label="จัดการ" />
            </tr>
          </thead>
          <tbody>
            {categories.length === 0 ? (
              <tr>
                <td colSpan={5} className="categories-table__empty">
                  ไม่พบหมวดหมู่สินค้าที่ตรงกับคำค้นหา
                </td>
              </tr>
            ) : (
              categories.map((category) => {
                const isSelected = category.id === selectedId;
                const isDragging = category.id === draggedId;
                const isDragOver = category.id === dragOverId;

                return (
                  <tr
                    key={category.id}
                    draggable={canReorder}
                    onDragStart={() => handleDragStart(category.id)}
                    onDragOver={(e) => handleDragOver(e, category.id)}
                    onDrop={(e) => handleDrop(e, category.id)}
                    onDragEnd={handleDragEnd}
                    onClick={() => onEdit(category)}
                    className={[
                      'categories-table__row',
                      isSelected ? 'categories-table__row--selected' : '',
                      isDragging ? 'categories-table__row--dragging' : '',
                      isDragOver ? 'categories-table__row--drag-over' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <td className="col-order">
                      <div className="cell-order">
                        <span
                          className={`drag-handle ${!canReorder ? 'drag-handle--disabled' : ''}`}
                          title={canReorder ? 'ลากเพื่อจัดลำดับ' : 'ล้างคำค้นหาเพื่อจัดลำดับ'}
                          aria-hidden="true"
                        >
                          <DragGripIcon size={15} />
                        </span>
                        <span className="order-num">{category.displayOrder}</span>
                      </div>
                    </td>

                    <td className="col-name">
                      <div className="cell-name">
                        <span
                          className="color-dot"
                          style={{
                            backgroundColor: category.showOnTablet
                              ? category.badgeColor
                              : '#CBD5E1',
                          }}
                          aria-hidden="true"
                        />
                        <span
                          className={`category-name ${
                            !category.showOnTablet ? 'category-name--muted' : ''
                          }`}
                        >
                          {category.name}
                        </span>
                      </div>
                    </td>

                    <td className="col-count">
                      <span className="product-count">{category.productCount} รายการ</span>
                    </td>

                    <td className="col-status">
                      <span
                        className={`status-inline ${
                          category.showOnTablet
                            ? 'status-inline--active'
                            : 'status-inline--muted'
                        }`}
                      >
                        <span className="status-inline__dot" aria-hidden="true" />
                        <span>{category.showOnTablet ? 'แสดงบน POS' : 'ซ่อนอยู่'}</span>
                      </span>
                    </td>

                    <td className="col-actions">
                      <div
                        className="cell-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="action-btn action-btn--edit"
                          onClick={() => onEdit(category)}
                        >
                          แก้ไข
                        </button>
                        <button
                          type="button"
                          className="action-btn action-btn--delete"
                          onClick={() => onDeleteRequest(category)}
                        >
                          ลบ
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
