import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CloseIcon, PlusIcon, StoreIcon } from '../../components/Icons';
import { api } from '../../lib/api';
import type { BranchOption } from '../../types/category';
import type { DiningTableItem, StoreItem } from '../../types/store';
import './StoresPage.css';

interface StoresPageProps {
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
  onStoresChanged: (branches: BranchOption[]) => void;
  onTriggerSync: () => void;
}

interface StoreSettingsDraft {
  name: string;
  code: string;
  status: 'active' | 'setup';
  terminalInfo: string;
  phone: string;
  address: string;
  taxId: string;
  vatRate: string;
  serviceChargeRate: string;
  promptPayId: string;
  receiptHeader: string;
  receiptFooter: string;
}

function toSettingsDraft(store: StoreItem): StoreSettingsDraft {
  return {
    name: store.name,
    code: store.code,
    status: store.status,
    terminalInfo: store.terminalInfo,
    phone: store.phone,
    address: store.address,
    taxId: store.taxId,
    vatRate: String(store.vatRate),
    serviceChargeRate: String(store.serviceChargeRate),
    promptPayId: store.promptPayId,
    receiptHeader: store.receiptHeader,
    receiptFooter: store.receiptFooter,
  };
}

export function StoresPage({
  selectedBranchId,
  onSelectBranch,
  onStoresChanged,
  onTriggerSync,
}: StoresPageProps) {
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeStoreId, setActiveStoreId] = useState<string>(selectedBranchId);
  const [activeTab, setActiveTab] = useState<'tables' | 'settings'>('tables');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Store Settings draft
  const [settingsDraft, setSettingsDraft] = useState<StoreSettingsDraft | null>(null);
  const [settingsForId, setSettingsForId] = useState<string>('');
  const [settingsError, setSettingsError] = useState<string | null>(null);

  // Create Store drawer
  const [createStoreOpen, setCreateStoreOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreCode, setNewStoreCode] = useState('');
  const [newStorePhone, setNewStorePhone] = useState('');
  const [newStoreTables, setNewStoreTables] = useState('12');
  const [newStoreError, setNewStoreError] = useState<string | null>(null);

  // Table Create / Edit drawer
  const [tableDrawerOpen, setTableDrawerOpen] = useState(false);
  const [tableMode, setTableMode] = useState<'create' | 'edit'>('create');
  const [editingTable, setEditingTable] = useState<DiningTableItem | null>(null);
  const [tableName, setTableName] = useState('');
  const [tableActive, setTableActive] = useState(true);
  const [tableError, setTableError] = useState<string | null>(null);

  // Bulk Add Tables modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkCount, setBulkCount] = useState('4');
  const [bulkPrefix, setBulkPrefix] = useState('');
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Delete several tables: null while not choosing; tied to the store it started on.
  const [picking, setPicking] = useState<{ storeId: string; ids: string[] } | null>(null);
  const [confirmPicked, setConfirmPicked] = useState(false);
  const [deletingPicked, setDeletingPicked] = useState(false);

  // Delete confirmations
  const [deleteTableTarget, setDeleteTableTarget] = useState<DiningTableItem | null>(null);
  const [deleteStoreTarget, setDeleteStoreTarget] = useState<StoreItem | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    onTriggerSync();
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const onSelectBranchRef = useRef(onSelectBranch);
  const onStoresChangedRef = useRef(onStoresChanged);
  useEffect(() => {
    onSelectBranchRef.current = onSelectBranch;
    onStoresChangedRef.current = onStoresChanged;
  }, [onSelectBranch, onStoresChanged]);

  const applyStores = useCallback(
    (next: StoreItem[], preferId?: string) => {
      setStores(next);
      onStoresChangedRef.current(next.map((s) => ({ id: s.id, name: s.name })));
      if (preferId && next.some((s) => s.id === preferId)) {
        setActiveStoreId(preferId);
        onSelectBranchRef.current(preferId);
      } else {
        setActiveStoreId((prev) => {
          if (prev && next.some((s) => s.id === prev)) return prev;
          const fallback = next[0]?.id ?? '';
          if (fallback) onSelectBranchRef.current(fallback);
          return fallback;
        });
      }
    },
    []
  );

  const fetchStores = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.get<StoreItem[]>('/stores');
      applyStores(data);
    } catch {
      setLoadError(
        `เชื่อมต่อ Backend API (${api.baseUrl}) ไม่สำเร็จ กรุณารัน npm run start:dev ในโฟลเดอร์ backend`
      );
    } finally {
      setLoading(false);
    }
  }, [applyStores]);

  useEffect(() => {
    void fetchStores();
  }, [fetchStores]);

  // The POS opens and closes the store on another device, so keep asking.
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const fresh = await api.get<StoreItem[]>('/stores');
        setStores((prev) =>
          prev.map((s) => ({
            ...s,
            isOpen: fresh.find((f) => f.id === s.id)?.isOpen ?? s.isOpen,
          }))
        );
      } catch {
        // Keep what is on screen; the next tick retries.
      }
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const activeStore = useMemo(
    () => stores.find((s) => s.id === activeStoreId) ?? stores[0] ?? null,
    [stores, activeStoreId]
  );

  if (activeStore && settingsForId !== activeStore.id) {
    setSettingsForId(activeStore.id);
    setSettingsDraft(toSettingsDraft(activeStore));
    setSettingsError(null);
  }

  const tables = activeStore?.tables ?? [];
  const deleteLocked = activeStore?.status === 'active' && activeStore.isOpen;
  // Leaving the store, or the POS opening it, ends the choosing.
  const selecting = !deleteLocked && !!picking && picking.storeId === activeStore?.id;
  const picked = selecting ? tables.filter((t) => picking.ids.includes(t.id)) : [];

  const setPickedIds = (ids: string[]) => {
    if (activeStore) setPicking({ storeId: activeStore.id, ids });
  };

  // The API removes one table per request, so stop at the first failure and say how far it got.
  const handleDeletePicked = async () => {
    if (!activeStore) return;
    setDeletingPicked(true);
    let done = 0;
    let failure = '';
    for (const table of picked) {
      try {
        applyStores(
          await api.delete<StoreItem[]>(`/stores/${activeStore.id}/tables/${table.id}`)
        );
        done += 1;
      } catch (err) {
        failure = err instanceof Error ? err.message : 'ไม่สามารถลบโต๊ะได้';
        break;
      }
    }
    setDeletingPicked(false);
    setConfirmPicked(false);
    setPicking(null);
    showToast(
      failure ? `ลบได้ ${done} จาก ${picked.length} โต๊ะ: ${failure}` : `ลบ ${done} โต๊ะแล้ว`
    );
  };

  const tableStats = useMemo(() => {
    const list = activeStore?.tables ?? [];
    const activeCount = list.filter((t) => t.isActive).length;
    return { total: list.length, activeCount };
  }, [activeStore]);

  const handleOpenCreateStore = () => {
    setNewStoreName('');
    setNewStoreCode('');
    setNewStorePhone('');
    setNewStoreTables('12');
    setNewStoreError(null);
    setCreateStoreOpen(true);
  };

  const handleCreateStore = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newStoreName.trim();
    if (!trimmed) {
      setNewStoreError('กรุณากรอกชื่อร้าน / สาขา');
      return;
    }
    const initialTableCount = Number.parseInt(newStoreTables, 10);

    try {
      const updated = await api.post<StoreItem[]>('/stores', {
        name: trimmed,
        code: newStoreCode.trim() || undefined,
        phone: newStorePhone.trim(),
        initialTableCount: Number.isNaN(initialTableCount)
          ? 0
          : Math.max(0, initialTableCount),
      });
      const created = updated.find((s) => s.name === trimmed);
      applyStores(updated, created?.id);
      setCreateStoreOpen(false);
      showToast(`เพิ่มร้าน "${trimmed}" ลงฐานข้อมูลแล้ว`);
    } catch (err) {
      setNewStoreError(
        err instanceof Error ? err.message : 'ไม่สามารถเพิ่มร้านได้'
      );
    }
  };

  const handleSaveSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeStore || !settingsDraft) return;
    const trimmed = settingsDraft.name.trim();
    if (!trimmed) {
      setSettingsError('กรุณากรอกชื่อร้าน / สาขา');
      return;
    }
    const vat = Number.parseFloat(settingsDraft.vatRate);
    const service = Number.parseFloat(settingsDraft.serviceChargeRate);
    if (Number.isNaN(vat) || vat < 0 || vat > 100) {
      setSettingsError('ภาษี VAT ต้องอยู่ระหว่าง 0 ถึง 100');
      return;
    }
    if (Number.isNaN(service) || service < 0 || service > 100) {
      setSettingsError('ค่าบริการต้องอยู่ระหว่าง 0 ถึง 100');
      return;
    }

    try {
      const updated = await api.patch<StoreItem[]>(`/stores/${activeStore.id}`, {
        name: trimmed,
        code: settingsDraft.code.trim(),
        status: settingsDraft.status,
        terminalInfo: settingsDraft.terminalInfo.trim(),
        phone: settingsDraft.phone.trim(),
        address: settingsDraft.address.trim(),
        taxId: settingsDraft.taxId.trim(),
        vatRate: vat,
        serviceChargeRate: service,
        promptPayId: settingsDraft.promptPayId.trim(),
        receiptHeader: settingsDraft.receiptHeader.trim(),
        receiptFooter: settingsDraft.receiptFooter.trim(),
      });
      applyStores(updated, activeStore.id);
      const refreshed = updated.find((s) => s.id === activeStore.id);
      if (refreshed) setSettingsDraft(toSettingsDraft(refreshed));
      setSettingsError(null);
      showToast(`บันทึกการตั้งค่าร้าน "${trimmed}" แล้ว`);
    } catch (err) {
      setSettingsError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าร้านได้'
      );
    }
  };

  const handleConfirmDeleteStore = async () => {
    if (!deleteStoreTarget) return;
    const target = deleteStoreTarget;
    try {
      const updated = await api.delete<StoreItem[]>(`/stores/${target.id}`);
      setDeleteStoreTarget(null);
      applyStores(updated);
      showToast(`ลบร้าน "${target.name}" แล้ว`);
    } catch (err) {
      setDeleteStoreTarget(null);
      showToast(err instanceof Error ? err.message : 'ไม่สามารถลบร้านได้');
    }
  };

  const handleOpenAddTable = () => {
    const nextNum = (activeStore?.tables.length ?? 0) + 1;
    setTableMode('create');
    setEditingTable(null);
    setTableName(String(nextNum));
    setTableActive(true);
    setTableError(null);
    setTableDrawerOpen(true);
  };

  const handleOpenEditTable = (table: DiningTableItem) => {
    setTableMode('edit');
    setEditingTable(table);
    setTableName(table.name);
    setTableActive(table.isActive);
    setTableError(null);
    setTableDrawerOpen(true);
  };

  const handleSubmitTable = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeStore) return;
    const trimmed = tableName.trim();
    if (!trimmed) {
      setTableError('กรุณากรอกชื่อหรือหมายเลขโต๊ะ');
      return;
    }

    try {
      const payload = {
        name: trimmed,
        isActive: tableActive,
      };
      const updated =
        tableMode === 'edit' && editingTable
          ? await api.patch<StoreItem[]>(
              `/stores/${activeStore.id}/tables/${editingTable.id}`,
              payload
            )
          : await api.post<StoreItem[]>(
              `/stores/${activeStore.id}/tables`,
              payload
            );
      applyStores(updated, activeStore.id);
      setTableDrawerOpen(false);
      showToast(
        tableMode === 'edit'
          ? `บันทึกโต๊ะ "${trimmed}" แล้ว`
          : `เพิ่มโต๊ะ "${trimmed}" แล้ว`
      );
    } catch (err) {
      setTableError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกโต๊ะได้'
      );
    }
  };

  const handleToggleTableActive = async (table: DiningTableItem) => {
    if (!activeStore) return;
    try {
      const updated = await api.patch<StoreItem[]>(
        `/stores/${activeStore.id}/tables/${table.id}`,
        { isActive: !table.isActive }
      );
      applyStores(updated, activeStore.id);
      showToast(
        !table.isActive
          ? `เปิดใช้งานโต๊ะ "${table.name}" แล้ว`
          : `ปิดใช้งานโต๊ะ "${table.name}" แล้ว`
      );
    } catch {
      void fetchStores();
    }
  };

  const handleBulkAddTables = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeStore) return;
    const count = Number.parseInt(bulkCount, 10);
    if (Number.isNaN(count) || count < 1 || count > 50) {
      setBulkError('จำนวนโต๊ะต้องอยู่ระหว่าง 1 ถึง 50');
      return;
    }

    try {
      const updated = await api.post<StoreItem[]>(
        `/stores/${activeStore.id}/tables/bulk`,
        {
          count,
          prefix: bulkPrefix.trim(),
        }
      );
      applyStores(updated, activeStore.id);
      setBulkOpen(false);
      showToast(`เพิ่มโต๊ะใหม่ ${count} โต๊ะแล้ว`);
    } catch (err) {
      setBulkError(
        err instanceof Error ? err.message : 'ไม่สามารถเพิ่มโต๊ะได้'
      );
    }
  };

  const handleConfirmDeleteTable = async () => {
    if (!activeStore || !deleteTableTarget) return;
    const target = deleteTableTarget;
    try {
      const updated = await api.delete<StoreItem[]>(
        `/stores/${activeStore.id}/tables/${target.id}`
      );
      setDeleteTableTarget(null);
      applyStores(updated, activeStore.id);
      showToast(`ลบโต๊ะ "${target.name}" แล้ว`);
    } catch (err) {
      setDeleteTableTarget(null);
      showToast(err instanceof Error ? err.message : 'ไม่สามารถลบโต๊ะได้');
    }
  };

  return (
    <div className="stores-page">
      {loadError && (
        <div className="api-error-banner" role="alert">
          <span>{loadError}</span>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => void fetchStores()}
          >
            ลองเชื่อมต่อใหม่
          </button>
        </div>
      )}

      {loading ? (
        <div className="card loading-state" role="status">
          กำลังโหลดข้อมูลร้านค้าและโต๊ะจากฐานข้อมูล...
        </div>
      ) : (
        <div className="stores-layout">
          {/* Left Store List */}
          <aside className="card store-list-card" aria-label="รายชื่อร้านค้าและสาขา">
            <div className="store-list-card__header">
              <h2 className="store-list-card__title">
                ร้านค้า / สาขา ({stores.length})
              </h2>
              <button
                type="button"
                className="btn btn--primary store-add-btn"
                onClick={handleOpenCreateStore}
              >
                <PlusIcon size={15} />
                <span>เพิ่มร้าน</span>
              </button>
            </div>

            <div className="store-list" role="listbox" aria-label="เลือกร้าน">
              {stores.map((store) => {
                const isSelected = store.id === activeStore?.id;
                return (
                  <button
                    key={store.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`store-item-btn ${
                      isSelected ? 'store-item-btn--selected' : ''
                    }`}
                    onClick={() => {
                      setActiveStoreId(store.id);
                      onSelectBranch(store.id);
                    }}
                  >
                    <div className="store-item-btn__top">
                      <span className="store-item-btn__name">
                        <StoreIcon size={15} />
                        <span>{store.name}</span>
                      </span>
                      <span
                        className={`store-status-dot ${
                          store.status === 'active'
                            ? 'store-status-dot--active'
                            : 'store-status-dot--setup'
                        }`}
                      />
                    </div>
                    <div className="store-item-btn__meta">
                      <span>{store.code}</span>
                      <span>•</span>
                      <span>{store.tableCount} โต๊ะ</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Panel: Tables & Store Settings */}
          {activeStore && (
            <div className="store-detail-col">
              <div className="ir-subbar">
                <div className="underline-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'tables'}
                    className={`underline-tab ${
                      activeTab === 'tables' ? 'underline-tab--active' : ''
                    }`}
                    onClick={() => setActiveTab('tables')}
                  >
                    จัดการโต๊ะ ({tableStats.total})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'settings'}
                    className={`underline-tab ${
                      activeTab === 'settings' ? 'underline-tab--active' : ''
                    }`}
                    onClick={() => setActiveTab('settings')}
                  >
                    การตั้งค่าร้าน
                  </button>
                </div>
              </div>

              {activeTab === 'tables' ? (
                <div className="tables-panel">
                  <div className="kpi-grid tables-kpi-grid">
                    <div className="card kpi-card">
                      <div className="kpi-card__text">
                        <span className="kpi-card__label">โต๊ะทั้งหมด</span>
                        <strong className="kpi-card__value">
                          {tableStats.total} โต๊ะ
                        </strong>
                      </div>
                    </div>
                    <div className="card kpi-card">
                      <div className="kpi-card__text">
                        <span className="kpi-card__label">เปิดใช้งานอยู่</span>
                        <strong className="kpi-card__value kpi-card__value--success">
                          {tableStats.activeCount} โต๊ะ
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`products-toolbar tables-toolbar ${
                      selecting ? 'tables-toolbar--picking' : ''
                    }`}
                  >
                    <div className="toolbar-actions">
                      {selecting ? (
                        <>
                          <button
                            type="button"
                            className="btn btn--secondary"
                            onClick={() =>
                              setPickedIds(
                                picked.length === tables.length ? [] : tables.map((t) => t.id)
                              )
                            }
                          >
                            {picked.length === tables.length ? 'ไม่เลือกเลย' : 'เลือกทั้งหมด'}
                          </button>
                          <button
                            type="button"
                            className="btn btn--secondary"
                            onClick={() => setPicking(null)}
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            className="btn btn--danger"
                            disabled={picked.length === 0}
                            onClick={() => setConfirmPicked(true)}
                          >
                            ลบที่เลือก ({picked.length})
                          </button>
                        </>
                      ) : (
                        <>
                      <button
                        type="button"
                        className="btn btn--secondary"
                        disabled={deleteLocked || tables.length === 0}
                        aria-describedby={deleteLocked ? 'delete-table-locked' : undefined}
                        onClick={() => setPickedIds([])}
                      >
                        <span>ลบหลายโต๊ะ</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={() => {
                          setBulkCount('4');
                          setBulkPrefix('');
                          setBulkError(null);
                          setBulkOpen(true);
                        }}
                      >
                        <span>เพิ่มหลายโต๊ะ</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={handleOpenAddTable}
                      >
                        <PlusIcon size={16} />
                        <span>เพิ่มโต๊ะ</span>
                      </button>
                        </>
                      )}
                    </div>
                  </div>

                  {tables.length === 0 ? (
                    <div className="card tables-empty">
                      <p>ยังไม่มีโต๊ะในร้านนี้</p>
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={handleOpenAddTable}
                      >
                        <PlusIcon size={16} />
                        <span>เพิ่มโต๊ะแรก</span>
                      </button>
                    </div>
                  ) : (
                    <>
                    {deleteLocked && (
                      <p id="delete-table-locked" className="tables-lock-notice">
                        ร้านเปิดอยู่ ปิดร้านบน POS ก่อนจึงลบโต๊ะได้
                      </p>
                    )}
                    <div className="tables-grid">
                      {tables.map((table) => (
                        <div
                          key={table.id}
                          className={`card table-card ${
                            !table.isActive ? 'table-card--inactive' : ''
                          }`}
                        >
                          <div className="table-card__top">
                            <strong className="table-card__name">
                              โต๊ะ {table.name}
                            </strong>
                            {selecting ? (
                              <input
                                type="checkbox"
                                className="table-card__pick"
                                aria-label={`เลือกโต๊ะ ${table.name} เพื่อลบ`}
                                checked={picking.ids.includes(table.id)}
                                onChange={(e) =>
                                  setPickedIds(
                                    e.target.checked
                                      ? [...picking.ids, table.id]
                                      : picking.ids.filter((id) => id !== table.id)
                                  )
                                }
                              />
                            ) : (
                            <button
                              type="button"
                              role="switch"
                              aria-checked={table.isActive}
                              aria-label={`เปิดหรือปิดใช้งานโต๊ะ ${table.name}`}
                              className={`toggle-switch ${
                                table.isActive ? 'toggle-switch--on' : ''
                              }`}
                              onClick={() => void handleToggleTableActive(table)}
                            >
                              <span className="toggle-switch__knob" />
                            </button>
                            )}
                          </div>

                          {!selecting && (
                          <div className="table-card__actions">
                            <button
                              type="button"
                              className="action-btn action-btn--edit"
                              onClick={() => handleOpenEditTable(table)}
                            >
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              className="action-btn action-btn--delete"
                              disabled={deleteLocked}
                              aria-describedby={
                                deleteLocked
                                  ? 'delete-table-locked'
                                  : undefined
                              }
                              onClick={() => setDeleteTableTarget(table)}
                            >
                              {deleteLocked ? 'ลบไม่ได้' : 'ลบโต๊ะ'}
                            </button>
                          </div>
                          )}
                        </div>
                      ))}
                    </div>
                    </>
                  )}
                </div>
              ) : (
                settingsDraft && (
                  <form
                    className="card store-settings-card"
                    onSubmit={(e) => void handleSaveSettings(e)}
                    noValidate
                  >
                    <div className="store-settings-card__body">
                      <div className="form-row-2">
                        <div className="form-field">
                          <label htmlFor="store-name" className="form-field__label">
                            ชื่อร้าน / สาขา
                          </label>
                          <input
                            id="store-name"
                            type="text"
                            className="form-field__input"
                            value={settingsDraft.name}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev ? { ...prev, name: e.target.value } : prev
                              )
                            }
                            required
                          />
                        </div>

                        <div className="form-field">
                          <label htmlFor="store-code" className="form-field__label">
                            รหัสร้าน (Code)
                          </label>
                          <input
                            id="store-code"
                            type="text"
                            className="form-field__input"
                            value={settingsDraft.code}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev ? { ...prev, code: e.target.value } : prev
                              )
                            }
                            required
                          />
                        </div>
                      </div>

                      <div className="form-row-2">
                        <div className="form-field">
                          <label htmlFor="store-status" className="form-field__label">
                            สถานะร้าน
                          </label>
                          <select
                            id="store-status"
                            className="form-field__input"
                            value={settingsDraft.status}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      status: e.target.value as 'active' | 'setup',
                                    }
                                  : prev
                              )
                            }
                          >
                            <option value="active">เปิดให้บริการ (Active)</option>
                            <option value="setup">กำลังตั้งค่า (Setup)</option>
                          </select>
                        </div>

                        <div className="form-field">
                          <label htmlFor="store-phone" className="form-field__label">
                            เบอร์โทรศัพท์ร้าน
                          </label>
                          <input
                            id="store-phone"
                            type="text"
                            className="form-field__input"
                            placeholder="เช่น 02-123-4567"
                            value={settingsDraft.phone}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev ? { ...prev, phone: e.target.value } : prev
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className="form-field">
                        <label htmlFor="store-address" className="form-field__label">
                          ที่อยู่ร้าน
                        </label>
                        <input
                          id="store-address"
                          type="text"
                          className="form-field__input"
                          placeholder="ที่อยู่สำหรับแสดงบนใบเสร็จ"
                          value={settingsDraft.address}
                          onChange={(e) =>
                            setSettingsDraft((prev) =>
                              prev ? { ...prev, address: e.target.value } : prev
                            )
                          }
                        />
                      </div>

                      <div className="form-row-3">
                        <div className="form-field">
                          <label htmlFor="store-vat" className="form-field__label">
                            ภาษี VAT (%)
                          </label>
                          <input
                            id="store-vat"
                            type="number"
                            step="0.5"
                            min="0"
                            max="100"
                            className="form-field__input"
                            value={settingsDraft.vatRate}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev ? { ...prev, vatRate: e.target.value } : prev
                              )
                            }
                          />
                        </div>

                        <div className="form-field">
                          <label htmlFor="store-service" className="form-field__label">
                            Service Charge (%)
                          </label>
                          <input
                            id="store-service"
                            type="number"
                            step="0.5"
                            min="0"
                            max="100"
                            className="form-field__input"
                            value={settingsDraft.serviceChargeRate}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev
                                  ? { ...prev, serviceChargeRate: e.target.value }
                                  : prev
                              )
                            }
                          />
                        </div>

                        <div className="form-field">
                          <label htmlFor="store-promptpay" className="form-field__label">
                            พร้อมเพย์ (PromptPay)
                          </label>
                          <input
                            id="store-promptpay"
                            type="text"
                            className="form-field__input"
                            placeholder="เบอร์โทร / เลขบัตร / Tax ID"
                            value={settingsDraft.promptPayId}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev
                                  ? { ...prev, promptPayId: e.target.value }
                                  : prev
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className="form-row-2">
                        <div className="form-field">
                          <label htmlFor="store-taxid" className="form-field__label">
                            เลขประจำตัวผู้เสียภาษี
                          </label>
                          <input
                            id="store-taxid"
                            type="text"
                            className="form-field__input"
                            value={settingsDraft.taxId}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev ? { ...prev, taxId: e.target.value } : prev
                              )
                            }
                          />
                        </div>

                        <div className="form-field">
                          <label htmlFor="store-terminal" className="form-field__label">
                            อุปกรณ์ POS ประจำร้าน
                          </label>
                          <input
                            id="store-terminal"
                            type="text"
                            className="form-field__input"
                            value={settingsDraft.terminalInfo}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev
                                  ? { ...prev, terminalInfo: e.target.value }
                                  : prev
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className="form-row-2">
                        <div className="form-field">
                          <label htmlFor="store-header" className="form-field__label">
                            ข้อความหัวใบเสร็จ
                          </label>
                          <input
                            id="store-header"
                            type="text"
                            className="form-field__input"
                            value={settingsDraft.receiptHeader}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev
                                  ? { ...prev, receiptHeader: e.target.value }
                                  : prev
                              )
                            }
                          />
                        </div>

                        <div className="form-field">
                          <label htmlFor="store-footer" className="form-field__label">
                            ข้อความท้ายใบเสร็จ
                          </label>
                          <input
                            id="store-footer"
                            type="text"
                            className="form-field__input"
                            value={settingsDraft.receiptFooter}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev
                                  ? { ...prev, receiptFooter: e.target.value }
                                  : prev
                              )
                            }
                          />
                        </div>
                      </div>

                      {settingsError && (
                        <p className="form-card__error" role="alert">
                          {settingsError}
                        </p>
                      )}
                    </div>

                    <div className="store-settings-card__footer">
                      <button
                        type="button"
                        className="btn-inline btn-inline--danger"
                        disabled={stores.length <= 1}
                        onClick={() => setDeleteStoreTarget(activeStore)}
                      >
                        ลบร้านนี้
                      </button>

                      <div className="drawer-footer-right">
                        <button
                          type="button"
                          className="btn btn--secondary"
                          onClick={() => {
                            setSettingsDraft(toSettingsDraft(activeStore));
                            setSettingsError(null);
                          }}
                        >
                          ยกเลิก
                        </button>
                        <button type="submit" className="btn btn--success">
                          บันทึกการตั้งค่าร้าน
                        </button>
                      </div>
                    </div>
                  </form>
                )
              )}
            </div>
          )}
        </div>
      )}

      {/* Drawer: Add New Store */}
      {createStoreOpen && (
        <div
          className="drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-store-title"
          onClick={() => setCreateStoreOpen(false)}
        >
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-panel__header">
              <h2 id="create-store-title" className="drawer-panel__title">
                เพิ่มร้านค้า / สาขาใหม่
              </h2>
              <button
                type="button"
                className="drawer-panel__close"
                aria-label="ปิดหน้าต่าง"
                onClick={() => setCreateStoreOpen(false)}
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <form
              className="drawer-panel__form"
              onSubmit={(e) => void handleCreateStore(e)}
              noValidate
            >
              <div className="drawer-panel__body">
                <div className="form-field">
                  <label htmlFor="new-store-name" className="form-field__label">
                    ชื่อร้าน / สาขา
                  </label>
                  <input
                    id="new-store-name"
                    type="text"
                    className="form-field__input"
                    placeholder="เช่น Mellow Cafe, ร้านก๋วยเตี๋ยวป๊อกป๊อก"
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-row-2">
                  <div className="form-field">
                    <label htmlFor="new-store-code" className="form-field__label">
                      รหัสร้าน (เว้นว่างเพื่อสร้างอัตโนมัติ)
                    </label>
                    <input
                      id="new-store-code"
                      type="text"
                      className="form-field__input"
                      placeholder="เช่น MELLOW-01"
                      value={newStoreCode}
                      onChange={(e) => setNewStoreCode(e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="new-store-phone" className="form-field__label">
                      เบอร์โทรศัพท์
                    </label>
                    <input
                      id="new-store-phone"
                      type="text"
                      className="form-field__input"
                      placeholder="08x-xxx-xxxx"
                      value={newStorePhone}
                      onChange={(e) => setNewStorePhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-row-2">
                  <div className="form-field">
                    <label htmlFor="new-store-vat" className="form-field__label">
                      ภาษี VAT (%)
                    </label>
                    <input
                      id="new-store-vat"
                      type="number"
                      className="form-field__input"
                      value="7"
                      disabled
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="new-store-tables" className="form-field__label">
                      สร้างโต๊ะเริ่มต้น (โต๊ะ)
                    </label>
                    <input
                      id="new-store-tables"
                      type="number"
                      min="0"
                      max="100"
                      className="form-field__input"
                      value={newStoreTables}
                      onChange={(e) => setNewStoreTables(e.target.value)}
                    />
                  </div>
                </div>

                {newStoreError && (
                  <p className="form-card__error" role="alert">
                    {newStoreError}
                  </p>
                )}
              </div>

              <div className="drawer-panel__footer">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => setCreateStoreOpen(false)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="btn btn--success">
                  บันทึก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Drawer: Add / Edit Table */}
      {tableDrawerOpen && (
        <div
          className="drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="table-drawer-title"
          onClick={() => setTableDrawerOpen(false)}
        >
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-panel__header">
              <h2 id="table-drawer-title" className="drawer-panel__title">
                {tableMode === 'edit' ? 'แก้ไขโต๊ะ' : 'เพิ่มโต๊ะใหม่'}
              </h2>
              <button
                type="button"
                className="drawer-panel__close"
                aria-label="ปิดหน้าต่าง"
                onClick={() => setTableDrawerOpen(false)}
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <form
              className="drawer-panel__form"
              onSubmit={(e) => void handleSubmitTable(e)}
              noValidate
            >
              <div className="drawer-panel__body">
                <div className="form-field">
                  <label htmlFor="table-name-input" className="form-field__label">
                    ชื่อ / หมายเลขโต๊ะ
                  </label>
                  <input
                    id="table-name-input"
                    type="text"
                    className="form-field__input"
                    placeholder="เช่น 1, 2, A1, VIP-1"
                    value={tableName}
                    onChange={(e) => setTableName(e.target.value)}
                    required
                  />
                </div>

                <div className="toggle-card">
                  <div className="toggle-card__text">
                    <span className="toggle-card__title" id="table-active-toggle">
                      เปิดใช้งานโต๊ะนี้บน POS
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={tableActive}
                    aria-labelledby="table-active-toggle"
                    className={`toggle-switch ${
                      tableActive ? 'toggle-switch--on' : ''
                    }`}
                    onClick={() => setTableActive((prev) => !prev)}
                  >
                    <span className="toggle-switch__knob" />
                  </button>
                </div>

                {tableError && (
                  <p className="form-card__error" role="alert">
                    {tableError}
                  </p>
                )}
              </div>

              <div className="drawer-panel__footer">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => setTableDrawerOpen(false)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="btn btn--success">
                  บันทึก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Bulk Add Tables */}
      {bulkOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-tables-title"
          onClick={() => setBulkOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 id="bulk-tables-title" className="modal-card__title">
              เพิ่มหลายโต๊ะพร้อมกัน
            </h3>
            <form
              className="bulk-tables-form"
              onSubmit={(e) => void handleBulkAddTables(e)}
              noValidate
            >
              <div className="form-row-2">
                <div className="form-field">
                  <label htmlFor="bulk-count" className="form-field__label">
                    จำนวนโต๊ะที่เพิ่ม
                  </label>
                  <input
                    id="bulk-count"
                    type="number"
                    min="1"
                    max="50"
                    className="form-field__input"
                    value={bulkCount}
                    onChange={(e) => setBulkCount(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="bulk-prefix" className="form-field__label">
                    คำนำหน้า (เช่น A, VIP-)
                  </label>
                  <input
                    id="bulk-prefix"
                    type="text"
                    className="form-field__input"
                    placeholder="เว้นว่าง = 1, 2, 3..."
                    value={bulkPrefix}
                    onChange={(e) => setBulkPrefix(e.target.value)}
                  />
                </div>
              </div>

              {bulkError && (
                <p className="form-card__error" role="alert">
                  {bulkError}
                </p>
              )}

              <div className="modal-card__actions">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => setBulkOpen(false)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="btn btn--success">
                  เพิ่มโต๊ะ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Table */}
      {deleteTableTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-table-title"
        >
          <div className="modal-card">
            <h3 id="delete-table-title" className="modal-card__title">
              ยืนยันการลบโต๊ะ
            </h3>
            <p className="modal-card__desc">
              ต้องการลบ <strong>“โต๊ะ {deleteTableTarget.name}”</strong> ใช่หรือไม่?
            </p>
            <div className="modal-card__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setDeleteTableTarget(null)}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => void handleConfirmDeleteTable()}
              >
                ลบโต๊ะ
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmPicked && picked.length > 0 && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-picked-title"
        >
          <div className="modal-card">
            <h3 id="delete-picked-title" className="modal-card__title">
              ลบ {picked.length} โต๊ะ
            </h3>
            <p className="modal-card__desc">
              โต๊ะ {picked.map((t) => t.name).join(', ')} ใช่หรือไม่?
            </p>
            <div className="modal-card__actions">
              <button
                type="button"
                className="btn btn--secondary"
                disabled={deletingPicked}
                onClick={() => setConfirmPicked(false)}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="btn btn--danger"
                disabled={deletingPicked}
                onClick={() => void handleDeletePicked()}
              >
                {deletingPicked ? 'กำลังลบ…' : `ลบ ${picked.length} โต๊ะ`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Store */}
      {deleteStoreTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-store-title"
        >
          <div className="modal-card">
            <h3 id="delete-store-title" className="modal-card__title">
              ยืนยันการลบร้านค้า
            </h3>
            <p className="modal-card__desc">
              ต้องการลบร้าน <strong>“{deleteStoreTarget.name}”</strong> และโต๊ะทั้งหมดในร้านนี้ ({deleteStoreTarget.tableCount} โต๊ะ) ใช่หรือไม่?
            </p>
            <div className="modal-card__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setDeleteStoreTarget(null)}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => void handleConfirmDeleteStore()}
              >
                ลบร้าน
              </button>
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
