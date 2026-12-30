import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircleIcon,
  CloseIcon,
  DollarIcon,
  SearchIcon,
  TagIcon,
} from '../../components/Icons';
import { api } from '../../lib/api';
import { Pagination } from '../../components/Pagination/Pagination';
import { usePagination } from '../../lib/usePagination';
import './SalesPage.css';

interface SaleItem {
  name: string;
  price: number;
  qty: number;
  detail?: string;
  note?: string;
}

interface SaleRecord {
  id: string;
  registerId: string;
  time: number;
  table: string;
  items: SaleItem[];
  total: number;
  discount: number;
  method: string;
  share?: string;
  voided?: {
    time: number;
    reason: string;
    by: string;
  };
}

interface SalesOverviewResponse {
  summary: {
    totalRevenue: number;
    billCount: number;
    voidCount: number;
    voidTotal: number;
    averageBill: number;
    openBillsCount: number;
    byMethod: Record<string, { count: number; total: number }>;
  };
  sales: SaleRecord[];
}

function toLocalDateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayDateKey(): string {
  return toLocalDateKey(Date.now());
}

function formatDateTime(ts: number): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTableLabel(table: string): string {
  if (!table) return 'หน้าร้าน';
  if (table === 'กลับบ้าน') return 'กลับบ้าน';
  return `โต๊ะ ${table}`;
}

export function SalesPage() {
  const [overview, setOverview] = useState<SalesOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'VOID'>('ALL');
  const [dateRange, setDateRange] = useState<'ALL' | 'TODAY' | '7D' | 'MONTH' | 'CUSTOM'>('ALL');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateKey);
  const [selectedSale, setSelectedSale] = useState<SaleRecord | null>(null);

  const fetchSales = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.get<SalesOverviewResponse>('/pos-registers/sales');
      setOverview(data);
    } catch {
      setLoadError(
        `เชื่อมต่อ Backend API (${api.baseUrl}) ไม่สำเร็จ กรุณารัน npm run start:dev ในโฟลเดอร์ backend`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSales();
  }, [fetchSales]);

  const dateFilteredSales = useMemo(() => {
    const list = overview?.sales ?? [];
    if (dateRange === 'ALL') return list;

    const now = new Date();
    const todayKey = toLocalDateKey(now.getTime());

    if (dateRange === 'TODAY') {
      return list.filter((s) => toLocalDateKey(s.time) === todayKey);
    }
    if (dateRange === 'CUSTOM') {
      if (!selectedDate) return list;
      return list.filter((s) => toLocalDateKey(s.time) === selectedDate);
    }
    if (dateRange === '7D') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
      return list.filter((s) => s.time >= start);
    }
    // MONTH
    const monthPrefix = todayKey.slice(0, 7);
    return list.filter((s) => toLocalDateKey(s.time).startsWith(monthPrefix));
  }, [overview, dateRange, selectedDate]);

  const filteredSales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dateFilteredSales.filter((sale) => {
      if (statusFilter === 'PAID' && sale.voided) return false;
      if (statusFilter === 'VOID' && !sale.voided) return false;
      if (!q) return true;
      return (
        sale.id.toLowerCase().includes(q) ||
        formatTableLabel(sale.table).toLowerCase().includes(q) ||
        sale.method.toLowerCase().includes(q) ||
        sale.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [dateFilteredSales, searchQuery, statusFilter]);

  const { pageItems, setPage, footer } = usePagination(filteredSales);

  const computedSummary = useMemo(() => {
    let totalRevenue = 0;
    let billCount = 0;
    let voidCount = 0;
    const byMethod: Record<string, { count: number; total: number }> = {};

    for (const sale of dateFilteredSales) {
      if (sale.voided) {
        voidCount++;
      } else {
        billCount++;
        totalRevenue += sale.total;
        const entry = byMethod[sale.method] ?? { count: 0, total: 0 };
        entry.count++;
        entry.total += sale.total;
        byMethod[sale.method] = entry;
      }
    }

    return {
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      billCount,
      voidCount,
      averageBill:
        billCount > 0 ? Math.round((totalRevenue / billCount) * 100) / 100 : 0,
      openBillsCount: overview?.summary.openBillsCount ?? 0,
      byMethod,
    };
  }, [dateFilteredSales, overview]);

  const todayKey = getTodayDateKey();
  const methodEntries = Object.entries(computedSummary.byMethod);

  return (
    <div className="sales-page">
      {loadError && (
        <div className="api-error-banner" role="alert">
          <span>{loadError}</span>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => void fetchSales()}
          >
            ลองเชื่อมต่อใหม่
          </button>
        </div>
      )}

      <div className="kpi-grid sales-kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-card__text">
            <span className="kpi-card__label">ยอดขายสุทธิ</span>
            <strong className="kpi-card__value kpi-card__value--success">
              ฿{computedSummary.totalRevenue.toLocaleString()}
            </strong>
          </div>
          <div className="kpi-card__icon kpi-card__icon--green">
            <DollarIcon size={20} />
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-card__text">
            <span className="kpi-card__label">บิลที่ชำระแล้ว</span>
            <strong className="kpi-card__value">
              {computedSummary.billCount} บิล
            </strong>
          </div>
          <div className="kpi-card__icon kpi-card__icon--orange">
            <CheckCircleIcon size={20} />
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-card__text">
            <span className="kpi-card__label">ยอดเฉลี่ยต่อบิล</span>
            <strong className="kpi-card__value">
              ฿{computedSummary.averageBill.toLocaleString()}
            </strong>
          </div>
          <div className="kpi-card__icon kpi-card__icon--amber">
            <TagIcon size={20} />
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-card__text">
            <span className="kpi-card__label">ยกเลิก (Void) / โต๊ะค้าง</span>
            <strong className="kpi-card__value">
              {computedSummary.voidCount} / {computedSummary.openBillsCount}
            </strong>
          </div>
          <div className="kpi-card__icon kpi-card__icon--orange">
            <TagIcon size={20} />
          </div>
        </div>
      </div>

      {methodEntries.length > 0 && (
        <div className="sales-methods-bar">
          {methodEntries.map(([method, stat]) => (
            <div key={method} className="sales-method-chip">
              <span className="sales-method-chip__label">{method}</span>
              <strong className="sales-method-chip__val">
                ฿{stat.total.toLocaleString()} ({stat.count} บิล)
              </strong>
            </div>
          ))}
        </div>
      )}

      <div className="products-toolbar">
        <div className="products-toolbar__left">
          <div className="search-box products-search">
            <SearchIcon size={16} className="search-box__icon" />
            <input
              type="search"
              className="search-box__input"
              placeholder="ค้นหาเลขบิล, โต๊ะ, เมนู หรือวิธีชำระ..."
              aria-label="ค้นหาประวัติบิล"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="filter-select"
            aria-label="กรองตามช่วงเวลา"
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value as 'ALL' | 'TODAY' | '7D' | 'MONTH' | 'CUSTOM');
              setPage(1);
            }}
          >
            <option value="ALL">ทุกวัน</option>
            <option value="TODAY">วันนี้</option>
            <option value="7D">7 วันล่าสุด</option>
            <option value="MONTH">เดือนนี้</option>
            <option value="CUSTOM">เลือกวันที่</option>
          </select>

          <input
            type="date"
            className="filter-select sales-date-input"
            aria-label="เลือกวันที่ต้องการดูยอดขาย"
            max={todayKey}
            value={dateRange === 'CUSTOM' ? selectedDate : ''}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker?.();
              } catch {
                // Fallback for browsers that do not allow programmatic showPicker
              }
            }}
            onChange={(e) => {
              const val = e.target.value;
              setPage(1);
              if (val) {
                setSelectedDate(val > todayKey ? todayKey : val);
                setDateRange('CUSTOM');
              } else {
                setDateRange('ALL');
              }
            }}
          />

          <select
            className="filter-select"
            aria-label="กรองตามสถานะบิล"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | 'PAID' | 'VOID');
              setPage(1);
            }}
          >
            <option value="ALL">ทุกสถานะ</option>
            <option value="PAID">ชำระแล้ว</option>
            <option value="VOID">ยกเลิก (Void)</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => void fetchSales()}
        >
          รีเฟรชยอดขาย
        </button>
      </div>

      {loading ? (
        <div className="card loading-state" role="status">
          กำลังโหลดยอดขายและประวัติบิลจากฐานข้อมูล...
        </div>
      ) : (
        <section className="card" aria-label="ตารางประวัติบิลขาย">
          <div className="categories-table-wrap">
            <table className="sales-table">
              <thead>
                <tr>
                  <th>เวลา</th>
                  <th>โต๊ะ</th>
                  <th>รายการ</th>
                  <th>ชำระโดย</th>
                  <th className="num-col">ยอดสุทธิ</th>
                  <th>สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="categories-table__empty">
                      ยังไม่มีประวัติบิลขายที่ซิงก์มาจาก Tablet POS
                    </td>
                  </tr>
                ) : (
                  pageItems.map((sale) => (
                    <tr
                      key={`${sale.registerId}:${sale.id}`}
                      className={`sales-table__row ${
                        sale.voided ? 'sales-table__row--void' : ''
                      }`}
                      onClick={() => setSelectedSale(sale)}
                    >
                      <td className="sales-col-time">{formatDateTime(sale.time)}</td>
                      <td>
                        <span className="sales-table-badge">
                          {formatTableLabel(sale.table)}
                        </span>
                      </td>
                      <td>
                        <span className="sales-items-summary">
                          {sale.items
                            .slice(0, 2)
                            .map((i) => `${i.name} ×${i.qty}`)
                            .join(', ')}
                          {sale.items.length > 2
                            ? ` +${sale.items.length - 2} รายการ`
                            : ''}
                          {sale.share ? ` (${sale.share})` : ''}
                        </span>
                      </td>
                      <td>{sale.method}</td>
                      <td className="num-col">
                        <strong className="price-text">
                          ฿{sale.total.toLocaleString()}
                        </strong>
                      </td>
                      <td>
                        {sale.voided ? (
                          <span className="sales-status sales-status--void">
                            ยกเลิก (Void)
                          </span>
                        ) : (
                          <span className="sales-status sales-status--paid">
                            ชำระแล้ว
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination {...footer} />
        </section>
      )}

      {selectedSale && (
        <div
          className="drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sale-detail-title"
          onClick={() => setSelectedSale(null)}
        >
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-panel__header">
              <h2 id="sale-detail-title" className="drawer-panel__title">
                บิล #{selectedSale.id}
              </h2>
              <button
                type="button"
                className="drawer-panel__close"
                aria-label="ปิดหน้าต่าง"
                onClick={() => setSelectedSale(null)}
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <div className="drawer-panel__body">
              <div className="sale-meta-grid">
                <div>
                  <span className="sale-meta-label">เวลา</span>
                  <strong>{formatDateTime(selectedSale.time)}</strong>
                </div>
                <div>
                  <span className="sale-meta-label">โต๊ะ</span>
                  <strong>{formatTableLabel(selectedSale.table)}</strong>
                </div>
                <div>
                  <span className="sale-meta-label">ชำระโดย</span>
                  <strong>{selectedSale.method}</strong>
                </div>
                <div>
                  <span className="sale-meta-label">สถานะ</span>
                  <strong>
                    {selectedSale.voided ? 'ยกเลิก (Void)' : 'ชำระแล้ว'}
                  </strong>
                </div>
              </div>

              {selectedSale.voided && (
                <div className="sale-void-box">
                  <strong>เหตุผลการยกเลิก:</strong> {selectedSale.voided.reason}
                  {selectedSale.voided.by ? ` · โดย ${selectedSale.voided.by}` : ''}
                </div>
              )}

              <ul className="sale-detail-list" role="list">
                {selectedSale.items.map((item, idx) => (
                  <li key={`${item.name}-${idx}`} className="sale-detail-item">
                    <div>
                      <div className="sale-detail-item__name">
                        {item.name} ×{item.qty}
                      </div>
                      {(item.detail || item.note) && (
                        <div className="sale-detail-item__meta">
                          {[item.detail, item.note].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                    <strong>
                      ฿{(item.price * item.qty).toLocaleString()}
                    </strong>
                  </li>
                ))}
              </ul>

              <div className="sale-detail-totals">
                {selectedSale.discount > 0 && (
                  <div className="sale-detail-row">
                    <span>ส่วนลด</span>
                    <span>-฿{selectedSale.discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="sale-detail-row sale-detail-row--grand">
                  <span>ยอดสุทธิ</span>
                  <strong>฿{selectedSale.total.toLocaleString()}</strong>
                </div>
              </div>
            </div>

            <div className="drawer-panel__footer">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setSelectedSale(null)}
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
