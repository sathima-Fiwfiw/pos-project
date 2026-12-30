import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircleIcon,
  RefreshIcon,
  CloseIcon,
  DollarIcon,
  SearchIcon,
  TagIcon,
} from '../../components/Icons';
import { api } from '../../lib/api';
import { Pagination } from '../../components/Pagination/Pagination';
import { usePagination } from '../../lib/usePagination';
import { toLocalDateKey } from '../../lib/date';
import { DateRangePicker, type DateRange } from './DateRangePicker';
import { exportSales } from '../../lib/salesExport';
import { BestSellers } from './BestSellers';
import { ProfitReport } from './ProfitReport';
import type { SaleLine } from '../../lib/profit';
import './SalesPage.css';

interface SaleItem {
  name: string;
  price: number;
  qty: number;
  detail?: string;
  note?: string;
}

interface SaleRecord {
  countsItems: boolean;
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
  lines?: SaleLine[];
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
  const [view, setView] = useState<'bills' | 'best'>('bills');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'VOID'>('ALL');
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const today = toLocalDateKey(Date.now());
    return { from: today, to: today };
  });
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
    if (!dateRange) return list;
    return list.filter((s) => {
      const day = toLocalDateKey(s.time);
      return day >= dateRange.from && day <= dateRange.to;
    });
  }, [overview, dateRange]);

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

      <div className="sales-views">
        {(
          [
            ['bills', 'ประวัติบิล'],
            ['best', 'เมนูขายดี'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`btn ${view === id ? 'btn--primary' : 'btn--secondary'}`}
            aria-pressed={view === id}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="products-toolbar">
        <div className="products-toolbar__left">
          {view === 'bills' && (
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
          )}

          <DateRangePicker
            value={dateRange}
            onChange={(range) => {
              setDateRange(range);
              setPage(1);
            }}
          />

          {view === 'bills' && (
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
          )}
        </div>

        <div className="sales-views">
          <button
            type="button"
            className="btn btn--success"
            disabled={loading || dateFilteredSales.length === 0}
            onClick={() =>
              exportSales(
                filteredSales,
                dateFilteredSales,
                formatTableLabel,
                `sales-${dateRange ? `${dateRange.from}_${dateRange.to}` : 'all'}.xlsx`
              )
            }
          >
            Export Excel
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => void fetchSales()}
          >
            <RefreshIcon />
            <span>รีเฟรชยอดขาย</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card loading-state" role="status">
          กำลังโหลดยอดขายและประวัติบิลจากฐานข้อมูล...
        </div>
      ) : view === 'best' ? (
        <BestSellers sales={dateFilteredSales} />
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
                      {dateRange
                        ? 'ไม่มีบิลในช่วงวันที่เลือก'
                        : 'ยังไม่มีประวัติบิลขายที่ซิงก์มาจาก Tablet POS'}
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

      {!loading && <ProfitReport sales={dateFilteredSales} />}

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
