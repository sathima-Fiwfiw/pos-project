import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightIcon,
  CheckCircleIcon,
  CloseIcon,
  CupIcon,
  DollarIcon,
  ImageUploadIcon,
  PlusIcon,
  SearchIcon,
  TagIcon,
  UploadIcon,
} from '../../components/Icons';
import {
  ExcelImportModal,
  type ExcelColumn,
} from '../../components/ExcelImportModal/ExcelImportModal';
import { api } from '../../lib/api';
import {
  downloadProductsTemplate,
  parseProductsSheet,
  pickDefaultProductSheet,
  type ImportedProductRow,
} from '../../lib/excel';
import type { Category } from '../../types/category';
import {
  PRODUCT_CATEGORY_STYLES,
  type Product,
  type ProductFormValues,
} from '../../types/product';
import './ProductsPage.css';

interface ProductsPageProps {
  onTriggerSync: () => void;
  onOpenRecipeForSku: (sku: string) => void;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const PRODUCT_EXCEL_COLUMNS: ExcelColumn<ImportedProductRow>[] = [
  { key: 'name', label: 'ชื่อสินค้า', render: (r) => r.name || '—' },
  { key: 'sku', label: 'รหัส SKU', render: (r) => r.sku || 'อัตโนมัติ' },
  { key: 'category', label: 'หมวดหมู่', render: (r) => r.category || 'ค่าเริ่มต้น' },
  {
    key: 'price',
    label: 'ราคาขาย',
    align: 'right',
    render: (r) =>
      r.price !== undefined ? `฿${r.price.toLocaleString()}` : 'คงเดิม / ฿0',
  },
  {
    key: 'isAvailable',
    label: 'เปิดขาย',
    align: 'center',
    render: (r) =>
      r.isAvailable === undefined
        ? r.price === undefined
          ? 'คงเดิม / ปิด'
          : 'เปิด'
        : r.isAvailable
          ? 'เปิด'
          : 'ปิด',
  },
];

function toProductForm(product: Product): ProductFormValues {
  return {
    name: product.name,
    sku: product.sku,
    category: product.category,
    price: product.price.toFixed(2),
    isAvailable: product.isAvailable,
    imageUrl: product.imageUrl ?? null,
  };
}

export function ProductsPage({
  onTriggerSync,
  onOpenRecipeForSku,
}: ProductsPageProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'ACTIVE' | 'PAUSED' | 'UNPRICED'
  >('ALL');
  const [pageSize, setPageSize] = useState(10);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mode, setMode] = useState<'edit' | 'create'>('edit');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<ProductFormValues>({
    name: '',
    sku: '',
    category: '',
    price: '0.00',
    isAvailable: true,
    imageUrl: null,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    onTriggerSync();
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [prodData, catData] = await Promise.all([
        api.get<Product[]>('/products'),
        api.get<Category[]>('/categories'),
      ]);
      setProducts(prodData);
      setCategories(catData);
    } catch {
      setLoadError(
        `เชื่อมต่อ Backend API (${api.baseUrl}) ไม่สำเร็จ กรุณารัน npm run start:dev ในโฟลเดอร์ backend`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const categoryNames = useMemo(
    () => categories.map((c) => c.name),
    [categories]
  );

  const categoryColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const cat of categories) {
      map[cat.name] = cat.badgeColor;
    }
    return map;
  }, [categories]);

  const editingProduct = useMemo(
    () => products.find((p) => p.id === selectedId) ?? null,
    [products, selectedId]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (statusFilter === 'ACTIVE' && !item.isAvailable) return false;
      if (statusFilter === 'PAUSED' && item.isAvailable) return false;
      if (statusFilter === 'UNPRICED' && item.price > 0) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = filteredProducts.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const activeCount = useMemo(
    () => products.filter((p) => p.isAvailable).length,
    [products]
  );

  const averagePrice = useMemo(() => {
    if (products.length === 0) return 0;
    const sum = products.reduce((acc, p) => acc + p.price, 0);
    return Math.round(sum / products.length);
  }, [products]);

  const handleOpenEdit = (product: Product) => {
    setMode('edit');
    setSelectedId(product.id);
    setFormValues(toProductForm(product));
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleStartCreate = () => {
    setMode('create');
    setSelectedId(null);
    setFormValues({
      name: '',
      sku: `PRD-${String(products.length + 1).padStart(3, '0')}`,
      category: categoryNames[0] ?? 'เครื่องดื่ม',
      price: '0.00',
      isAvailable: true,
      imageUrl: null,
    });
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleImageFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('กรุณาเลือกไฟล์รูปภาพ (PNG, JPG หรือ WebP)');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setFormError('ขนาดรูปภาพต้องไม่เกิน 5 MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setUploadingImage(true);
      setFormError(null);
      try {
        const res = await api.post<{ imageUrl: string }>(
          '/uploads/product-image',
          {
            dataUrl: reader.result,
            fileName: file.name,
          }
        );
        setFormValues((prev) => ({ ...prev, imageUrl: res.imageUrl }));
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ'
        );
      } finally {
        setUploadingImage(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleToggleRowAvailable = async (product: Product) => {
    const nextAvailable = !product.isAvailable;
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? {
              ...p,
              isAvailable: nextAvailable,
              stockMode: nextAvailable ? 'ตัดสต็อกตามสูตร' : 'ปิดขายชั่วคราว',
            }
          : p
      )
    );
    try {
      const updated = await api.patch<Product[]>(`/products/${product.id}`, {
        isAvailable: nextAvailable,
      });
      setProducts(updated);
      showToast(
        nextAvailable
          ? `เปิดขาย "${product.name}" แล้ว`
          : `ปิดขายชั่วคราว "${product.name}" แล้ว`
      );
    } catch {
      showToast(`เปลี่ยนสถานะ "${product.name}" ไม่สำเร็จ`);
      void fetchAll();
    }
  };

  const handleImportProducts = async (items: ImportedProductRow[]) => {
    const res = await api.post<{
      created: number;
      updated: number;
      skipped: number;
      products: Product[];
    }>('/products/import', { items });
    setProducts(res.products);
    const catData = await api.get<Category[]>('/categories');
    setCategories(catData);
    setPage(1);
    const parts: string[] = [];
    if (res.created > 0) parts.push(`เพิ่มใหม่ ${res.created}`);
    if (res.updated > 0) parts.push(`อัปเดต ${res.updated}`);
    showToast(`นำเข้าเมนูสำเร็จ (${parts.join(', ') || '0'} รายการ)`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const removedName = deleteTarget.name;
    try {
      const updated = await api.delete<Product[]>(`/products/${deleteTarget.id}`);
      setProducts(updated);
      setDeleteTarget(null);
      if (selectedId === deleteTarget.id) {
        setDrawerOpen(false);
        setSelectedId(null);
      }
      showToast(`ลบสินค้า "${removedName}" แล้ว`);
    } catch {
      setDeleteTarget(null);
      showToast('ไม่สามารถลบสินค้าได้');
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = formValues.name.trim();
    const trimmedSku = formValues.sku.trim().toUpperCase();
    const parsedPrice = Number.parseFloat(formValues.price);

    if (!trimmedName) {
      setFormError('กรุณากรอกชื่อสินค้า');
      return;
    }
    if (!trimmedSku) {
      setFormError('กรุณากรอกรหัส SKU');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setFormError('กรุณากรอกราคาขายให้ถูกต้อง');
      return;
    }

    const payload = {
      name: trimmedName,
      sku: trimmedSku,
      category: formValues.category,
      price: parsedPrice,
      isAvailable: formValues.isAvailable,
      imageUrl: formValues.imageUrl,
    };

    try {
      if (mode === 'edit' && editingProduct) {
        const updated = await api.patch<Product[]>(
          `/products/${editingProduct.id}`,
          payload
        );
        setProducts(updated);
        setDrawerOpen(false);
        showToast(`บันทึก "${trimmedName}" ลงฐานข้อมูลแล้ว`);
      } else {
        const updated = await api.post<Product[]>('/products', payload);
        setProducts(updated);
        setPage(1);
        setDrawerOpen(false);
        showToast(`เพิ่มสินค้า "${trimmedName}" ลงฐานข้อมูลแล้ว`);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้'
      );
    }
  };

  const previewPrice = Number.parseFloat(formValues.price) || 0;
  const previewCost = editingProduct?.recipeCost ?? 0;
  const previewMargin =
    previewPrice > 0
      ? Math.max(0, ((previewPrice - previewCost) / previewPrice) * 100)
      : 0;

  return (
    <div className="products-page">
      {loadError && (
        <div className="api-error-banner" role="alert">
          <span>{loadError}</span>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => void fetchAll()}
          >
            ลองเชื่อมต่อใหม่
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-card__text">
            <span className="kpi-card__label">สินค้าทั้งหมด</span>
            <strong className="kpi-card__value">{products.length} รายการ</strong>
          </div>
          <div className="kpi-card__icon kpi-card__icon--orange">
            <TagIcon size={20} />
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-card__text">
            <span className="kpi-card__label">เปิดขายอยู่</span>
            <strong className="kpi-card__value kpi-card__value--success">
              {activeCount} รายการ
            </strong>
          </div>
          <div className="kpi-card__icon kpi-card__icon--green">
            <CheckCircleIcon size={20} />
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-card__text">
            <span className="kpi-card__label">ราคาเฉลี่ยต่อเมนู</span>
            <strong className="kpi-card__value">฿{averagePrice}</strong>
          </div>
          <div className="kpi-card__icon kpi-card__icon--amber">
            <DollarIcon size={20} />
          </div>
        </div>
      </div>

      {/* Filter & Action Bar */}
      <div className="products-toolbar">
        <div className="products-toolbar__left">
          <div className="search-box products-search">
            <SearchIcon size={16} className="search-box__icon" />
            <input
              type="search"
              className="search-box__input"
              placeholder="ค้นหาชื่อสินค้า หรือ SKU..."
              aria-label="ค้นหาสินค้าหรือรหัส SKU"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="filter-select"
            aria-label="กรองตามหมวดหมู่"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">ทุกหมวดหมู่</option>
            {categoryNames.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            aria-label="กรองตามสถานะการขาย"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(
                e.target.value as 'ALL' | 'ACTIVE' | 'PAUSED' | 'UNPRICED'
              );
              setPage(1);
            }}
          >
            <option value="ALL">ทุกสถานะ</option>
            <option value="ACTIVE">เปิดขายอยู่</option>
            <option value="PAUSED">ปิดขายชั่วคราว</option>
            <option value="UNPRICED">ยังไม่ใส่ราคา (฿0)</option>
          </select>
        </div>

        <div className="toolbar-actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setImportOpen(true)}
          >
            <UploadIcon size={16} />
            <span>นำเข้า Excel</span>
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleStartCreate}
          >
            <PlusIcon size={16} />
            <span>เพิ่มสินค้า</span>
          </button>
        </div>
      </div>

      {/* Products Table */}
      {loading ? (
        <div className="card loading-state" role="status">
          กำลังโหลดรายการสินค้าจากฐานข้อมูล...
        </div>
      ) : (
        <section className="card" aria-label="ตารางรายการสินค้าและราคา">
          <div className="categories-table-wrap">
            <table className="products-table">
              <thead>
                <tr>
                  <th>ชื่อสินค้า</th>
                  <th className="pcol-category">หมวดหมู่</th>
                  <th className="pcol-price">ราคาขาย</th>
                  <th className="pcol-sell">เปิดขาย</th>
                  <th className="pcol-actions" aria-label="จัดการ" />
                </tr>
              </thead>
              <tbody>
                {pagedProducts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="categories-table__empty">
                      ไม่พบสินค้าที่ตรงกับเงื่อนไขที่เลือก
                    </td>
                  </tr>
                ) : (
                  pagedProducts.map((product) => {
                    const isSelected = drawerOpen && product.id === selectedId;
                    const badgeHex = categoryColorMap[product.category];
                    const catStyle =
                      PRODUCT_CATEGORY_STYLES[product.category] ??
                      (badgeHex
                        ? { bg: `${badgeHex}1A`, color: badgeHex }
                        : { bg: '#F3F4F6', color: '#4B5563' });
                    return (
                      <tr
                        key={product.id}
                        onClick={() => handleOpenEdit(product)}
                        className={`products-table__row ${
                          isSelected ? 'products-table__row--selected' : ''
                        }`}
                      >
                        <td>
                          <div className="product-cell">
                            {product.imageUrl ? (
                              <img
                                src={api.resolveAssetUrl(product.imageUrl) ?? undefined}
                                alt={product.name}
                                className="product-cell__img"
                              />
                            ) : (
                              <div
                                className="product-cell__thumb"
                                style={{
                                  backgroundColor: product.iconBg,
                                  color: product.iconColor,
                                }}
                                aria-hidden="true"
                              >
                                <CupIcon size={20} />
                              </div>
                            )}
                            <div className="product-cell__info">
                              <span className="product-cell__name">
                                {product.name}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="pcol-category">
                          <span
                            className="cat-chip"
                            style={{
                              backgroundColor: catStyle.bg,
                              color: catStyle.color,
                            }}
                          >
                            {product.category}
                          </span>
                        </td>
                        <td className="pcol-price">
                          <span className="price-text">฿{product.price}</span>
                        </td>
                        <td
                          className="pcol-sell"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            role="switch"
                            aria-checked={product.isAvailable}
                            aria-label={`เปิดหรือปิดขาย ${product.name}`}
                            className={`toggle-switch ${
                              product.isAvailable ? 'toggle-switch--on' : ''
                            }`}
                            onClick={() => void handleToggleRowAvailable(product)}
                          >
                            <span className="toggle-switch__knob" />
                          </button>
                        </td>
                        <td
                          className="pcol-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="cell-actions">
                            <button
                              type="button"
                              className="action-btn action-btn--edit"
                              onClick={() => handleOpenEdit(product)}
                            >
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              className="action-btn action-btn--delete"
                              onClick={() => setDeleteTarget(product)}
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

          <div className="categories-table-card__footer">
            <div className="pagination">
              <span>
                แสดง {pagedProducts.length} จาก {filteredProducts.length} รายการ
              </span>
              <span aria-hidden="true">•</span>
              <select
                className="page-size-select"
                aria-label="จำนวนรายการต่อหน้า"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                <option value={10}>10 / หน้า</option>
                <option value={25}>25 / หน้า</option>
                <option value={50}>50 / หน้า</option>
              </select>
            </div>
            <div className="pagination">
              <span>
                หน้า {safePage} / {totalPages}
              </span>
              <span aria-hidden="true">•</span>
              <button
                type="button"
                className="pagination__btn"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ก่อนหน้า
              </button>
              <span aria-hidden="true">|</span>
              <button
                type="button"
                className="pagination__btn"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                ถัดไป →
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Slide-Over Edit/Create Product Drawer */}
      {drawerOpen && (
        <div
          className="drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-drawer-title"
          onClick={() => setDrawerOpen(false)}
        >
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-panel__header">
              <div>
                <h2 id="product-drawer-title" className="drawer-panel__title">
                  {mode === 'edit' && editingProduct
                    ? 'แก้ไขสินค้า'
                    : 'เพิ่มสินค้าใหม่'}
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
                  <span className="form-field__label">รูปภาพสินค้า</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only-input"
                    onChange={(e) => {
                      handleImageFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />

                  {formValues.imageUrl ? (
                    <div className="image-preview-row">
                      <img
                        src={api.resolveAssetUrl(formValues.imageUrl) ?? undefined}
                        alt={formValues.name || 'ตัวอย่างรูปสินค้า'}
                        className="image-preview-row__thumb"
                      />
                      <div className="image-preview-row__actions">
                        <button
                          type="button"
                          className="btn-inline"
                          disabled={uploadingImage}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          {uploadingImage ? 'กำลังอัปโหลด...' : 'เปลี่ยนรูป'}
                        </button>
                        <button
                          type="button"
                          className="btn-inline btn-inline--danger"
                          disabled={uploadingImage}
                          onClick={() =>
                            setFormValues((prev) => ({ ...prev, imageUrl: null }))
                          }
                        >
                          ลบรูป
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingImage}
                      className={`image-dropzone ${
                        isDraggingImage ? 'image-dropzone--dragging' : ''
                      }`}
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingImage(true);
                      }}
                      onDragLeave={() => setIsDraggingImage(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingImage(false);
                        handleImageFile(e.dataTransfer.files?.[0]);
                      }}
                    >
                      <span className="image-dropzone__icon">
                        <ImageUploadIcon size={22} />
                      </span>
                      <span className="image-dropzone__title">
                        {uploadingImage
                          ? 'กำลังบันทึกรูปลงเครื่อง...'
                          : 'คลิกเพื่ออัปโหลดรูป'}
                      </span>
                    </button>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="product-name-input" className="form-field__label">
                    ชื่อสินค้า
                  </label>
                  <input
                    id="product-name-input"
                    type="text"
                    className="form-field__input"
                    value={formValues.name}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="เช่น ชาไทยเย็น, ข้าวผัดกุ้ง"
                    required
                  />
                </div>

                <div className="form-row-2">
                  <div className="form-field">
                    <label htmlFor="product-sku-input" className="form-field__label">
                      รหัส SKU
                    </label>
                    <input
                      id="product-sku-input"
                      type="text"
                      className={`form-field__input ${
                        mode === 'edit' ? 'form-field__input--muted' : ''
                      }`}
                      value={formValues.sku}
                      readOnly={mode === 'edit'}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, sku: e.target.value }))
                      }
                    />
                  </div>

                  <div className="form-field">
                    <label
                      htmlFor="product-category-select"
                      className="form-field__label"
                    >
                      หมวดหมู่
                    </label>
                    <select
                      id="product-category-select"
                      className="form-field__input"
                      value={formValues.category}
                      onChange={(e) =>
                        setFormValues((prev) => ({
                          ...prev,
                          category: e.target.value,
                        }))
                      }
                    >
                      {categoryNames.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="product-price-input" className="form-field__label">
                    ราคาขายหน้าร้าน
                  </label>
                  <div className="price-input-wrap">
                    <input
                      id="product-price-input"
                      type="number"
                      step="0.5"
                      min="0"
                      className="price-input-wrap__field"
                      value={formValues.price}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, price: e.target.value }))
                      }
                    />
                    <span className="price-input-wrap__unit">บาท</span>
                  </div>
                </div>

                {mode === 'edit' && editingProduct && (
                  <button
                    type="button"
                    className="recipe-link-card"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenRecipeForSku(editingProduct.sku);
                    }}
                  >
                    <div className="recipe-link-card__text">
                      <span className="recipe-link-card__title">
                        จัดการสูตรอาหาร
                      </span>
                      <span className="recipe-link-card__meta">
                        ต้นทุน ฿{previewCost.toFixed(2)} • กำไร{' '}
                        {previewMargin.toFixed(1)}%
                      </span>
                    </div>
                    <ArrowRightIcon size={18} className="recipe-link-card__arrow" />
                  </button>
                )}

                <div className="toggle-card">
                  <div className="toggle-card__text">
                    <span className="toggle-card__title" id="product-sell-toggle">
                      เปิดขายบน Tablet POS
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formValues.isAvailable}
                    aria-labelledby="product-sell-toggle"
                    className={`toggle-switch ${
                      formValues.isAvailable ? 'toggle-switch--on' : ''
                    }`}
                    onClick={() =>
                      setFormValues((prev) => ({
                        ...prev,
                        isAvailable: !prev.isAvailable,
                      }))
                    }
                  >
                    <span className="toggle-switch__knob" />
                  </button>
                </div>

                {formError && (
                  <p className="form-card__error" role="alert">
                    {formError}
                  </p>
                )}
              </div>

              <div className="drawer-panel__footer drawer-panel__footer--split">
                {mode === 'edit' && editingProduct ? (
                  <button
                    type="button"
                    className="btn-inline btn-inline--danger"
                    onClick={() => setDeleteTarget(editingProduct)}
                  >
                    ลบสินค้านี้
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
          aria-labelledby="delete-product-title"
        >
          <div className="modal-card">
            <h3 id="delete-product-title" className="modal-card__title">
              ยืนยันการลบสินค้า
            </h3>
            <p className="modal-card__desc">
              ต้องการลบเมนู <strong>“{deleteTarget.name}”</strong> ({deleteTarget.sku})
              ใช่หรือไม่? ข้อมูลสูตรอาหารและรูปภาพของเมนูนี้จะถูกลบไปด้วย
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
                ลบสินค้า
              </button>
            </div>
          </div>
        </div>
      )}

      <ExcelImportModal
        isOpen={importOpen}
        title="นำเข้าเมนูอาหารจาก Excel"
        columns={PRODUCT_EXCEL_COLUMNS}
        pickDefaultSheet={pickDefaultProductSheet}
        parseSheet={parseProductsSheet}
        onDownloadTemplate={downloadProductsTemplate}
        onImport={handleImportProducts}
        onClose={() => setImportOpen(false)}
      />

      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          <span className="toast__dot" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
