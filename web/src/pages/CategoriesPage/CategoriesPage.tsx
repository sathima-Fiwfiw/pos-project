import { useCallback, useEffect, useMemo, useState } from 'react';
import { CloseIcon, PlusIcon, SearchIcon } from '../../components/Icons';
import { api } from '../../lib/api';
import {
  BADGE_COLORS,
  type Category,
  type CategoryFormValues,
} from '../../types/category';
import { CategoriesTable } from './CategoriesTable';
import { CategoryFormCard } from './CategoryFormCard';
import { TabletPreviewCard } from './TabletPreviewCard';
import './CategoriesPage.css';

interface CategoriesPageProps {
  onTriggerSync: () => void;
}

function toFormValues(category: Category): CategoryFormValues {
  return {
    name: category.name,
    displayOrder: String(category.displayOrder),
    badgeColor: category.badgeColor,
    showOnTablet: category.showOnTablet,
    toKitchen: category.toKitchen ?? true,
  };
}

export function CategoriesPage({ onTriggerSync }: CategoriesPageProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mode, setMode] = useState<'create' | 'edit'>('edit');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<CategoryFormValues>({
    name: '',
    displayOrder: '1',
    badgeColor: BADGE_COLORS[0].hex,
    showOnTablet: true,
    toKitchen: true,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    onTriggerSync();
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 2600);
  };

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.get<Category[]>('/categories');
      setCategories(data);
      setSelectedId((prev) => prev ?? data[0]?.id ?? null);
    } catch {
      setLoadError(
        `เชื่อมต่อ Backend API (${api.baseUrl}) ไม่สำเร็จ กรุณารัน npm run start:dev ในโฟลเดอร์ backend`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCategories();
  }, [fetchCategories]);

  const editingCategory = useMemo(
    () => categories.find((c) => c.id === selectedId) ?? null,
    [categories, selectedId]
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(q));
  }, [categories, searchQuery]);

  const totalProducts = useMemo(
    () => categories.reduce((sum, item) => sum + item.productCount, 0),
    [categories]
  );

  const handleOpenEdit = (category: Category) => {
    setMode('edit');
    setSelectedId(category.id);
    setFormValues(toFormValues(category));
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleStartCreate = () => {
    setMode('create');
    setSelectedId(null);
    setFormValues({
      name: '',
      displayOrder: String(categories.length + 1),
      badgeColor: BADGE_COLORS[0].hex,
      showOnTablet: true,
      toKitchen: true,
    });
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleFormChange = (patch: Partial<CategoryFormValues>) => {
    setFormValues((prev) => ({ ...prev, ...patch }));
    if (formError) setFormError(null);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = formValues.name.trim();
    if (!trimmedName) {
      setFormError('กรุณากรอกชื่อหมวดหมู่สินค้า');
      return;
    }

    const parsedOrder = Number.parseInt(formValues.displayOrder, 10);
    const payload = {
      name: trimmedName,
      displayOrder: Number.isNaN(parsedOrder) ? undefined : Math.max(1, parsedOrder),
      badgeColor: formValues.badgeColor,
      showOnTablet: formValues.showOnTablet,
      toKitchen: formValues.toKitchen,
    };

    try {
      if (mode === 'edit' && editingCategory) {
        const updated = await api.patch<Category[]>(
          `/categories/${editingCategory.id}`,
          payload
        );
        setCategories(updated);
        setDrawerOpen(false);
        showToast(`บันทึก "${trimmedName}" ลงฐานข้อมูลแล้ว`);
      } else {
        const updated = await api.post<Category[]>('/categories', payload);
        setCategories(updated);
        const created = updated.find((c) => c.name === trimmedName);
        if (created) setSelectedId(created.id);
        setDrawerOpen(false);
        showToast(`เพิ่มหมวดหมู่ "${trimmedName}" ลงฐานข้อมูลแล้ว`);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้'
      );
    }
  };

  const handleReorder = async (sourceId: string, targetId: string) => {
    const sourceIndex = categories.findIndex((c) => c.id === sourceId);
    const targetIndex = categories.findIndex((c) => c.id === targetId);
    if (sourceIndex === -1 || targetIndex === -1) return;

    const reordered = [...categories];
    const [moved] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, moved);

    // Optimistic UI update
    const optimistic = reordered.map((item, idx) => ({
      ...item,
      displayOrder: idx + 1,
    }));
    setCategories(optimistic);

    try {
      const updated = await api.put<Category[]>('/categories/reorder', {
        orderedIds: optimistic.map((c) => c.id),
      });
      setCategories(updated);
      showToast('บันทึกลำดับลงฐานข้อมูลแล้ว');
    } catch {
      showToast('บันทึกลำดับไม่สำเร็จ ระบบคืนลำดับเดิม');
      void fetchCategories();
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const removedName = deleteTarget.name;
    try {
      const next = await api.delete<Category[]>(`/categories/${deleteTarget.id}`);
      setCategories(next);
      setDeleteTarget(null);
      if (selectedId === deleteTarget.id) {
        setSelectedId(next[0]?.id ?? null);
      }
      showToast(`ลบหมวดหมู่ "${removedName}" แล้ว`);
    } catch (err) {
      setDeleteTarget(null);
      showToast(
        err instanceof Error ? err.message : 'ไม่สามารถลบหมวดหมู่ได้'
      );
    }
  };

  return (
    <div className="categories-page">
      {loadError && (
        <div className="api-error-banner" role="alert">
          <span>{loadError}</span>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => void fetchCategories()}
          >
            ลองเชื่อมต่อใหม่
          </button>
        </div>
      )}

      <div className="action-row">
        <div className="action-row__left">
          <div className="search-box">
            <SearchIcon size={16} className="search-box__icon" />
            <input
              type="search"
              className="search-box__input"
              placeholder="ค้นหาหมวดหมู่..."
              aria-label="ค้นหาหมวดหมู่สินค้า"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-box__clear"
                aria-label="ล้างคำค้นหา"
                onClick={() => setSearchQuery('')}
              >
                <CloseIcon size={13} />
              </button>
            )}
          </div>
          <span className="action-row__summary">
            ทั้งหมด {categories.length} หมวดหมู่ • {totalProducts} สินค้า
          </span>
        </div>

        <button
          type="button"
          className="btn btn--primary btn--add"
          onClick={handleStartCreate}
        >
          <PlusIcon size={16} />
          <span>เพิ่มหมวดหมู่</span>
        </button>
      </div>

      {loading ? (
        <div className="card loading-state" role="status">
          กำลังโหลดข้อมูลจากฐานข้อมูล...
        </div>
      ) : (
        <>
          <CategoriesTable
            categories={filteredCategories}
            totalCount={categories.length}
            selectedId={drawerOpen ? selectedId : null}
            canReorder={searchQuery.trim() === ''}
            onEdit={handleOpenEdit}
            onDeleteRequest={setDeleteTarget}
            onReorder={(src, tgt) => void handleReorder(src, tgt)}
          />

          <TabletPreviewCard
            categories={categories}
            selectedId={selectedId}
            onSelectPreview={(cat) => setSelectedId(cat.id)}
          />
        </>
      )}

      <CategoryFormCard
        isOpen={drawerOpen}
        mode={mode}
        editingCategory={editingCategory}
        values={formValues}
        errorMessage={formError}
        onChange={handleFormChange}
        onClose={() => setDrawerOpen(false)}
        onSubmit={(e) => void handleSave(e)}
      />

      {deleteTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="modal-card">
            <h3 id="delete-modal-title" className="modal-card__title">
              ยืนยันการลบหมวดหมู่
            </h3>
            <p className="modal-card__desc">
              {deleteTarget.productCount > 0 ? (
                <>
                  ไม่สามารถลบหมวดหมู่ <strong>“{deleteTarget.name}”</strong> ได้
                  เนื่องจากยังมีสินค้าอยู่ <strong>{deleteTarget.productCount} รายการ</strong>{' '}
                  กรุณาย้ายหรือลบสินค้าออกจากหมวดนี้ก่อน
                </>
              ) : (
                <>
                  ต้องการลบหมวดหมู่ <strong>“{deleteTarget.name}”</strong> ใช่หรือไม่?
                </>
              )}
            </p>
            <div className="modal-card__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setDeleteTarget(null)}
              >
                {deleteTarget.productCount > 0 ? 'ปิด' : 'ยกเลิก'}
              </button>
              {deleteTarget.productCount === 0 && (
                <button
                  type="button"
                  className="btn btn--danger"
                  onClick={() => void handleConfirmDelete()}
                >
                  ลบหมวดหมู่
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          <span className="toast__dot" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
