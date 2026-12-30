import { useEffect, useState } from 'react';
import { Pagination } from '../../components/Pagination/Pagination';
import { api } from '../../lib/api';
import { formatAmount, formatUnitCost } from '../../lib/excel';
import { usePagination } from '../../lib/usePagination';

interface Receipt {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  totalCost: number;
  createdAt: string;
}

export function ReceiptsModal({ onClose }: { onClose: () => void }) {
  const [receipts, setReceipts] = useState<Receipt[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { pageItems, footer } = usePagination(receipts ?? []);

  useEffect(() => {
    api
      .get<Receipt[]>('/ingredients/receipts')
      .then(setReceipts)
      .catch(() => setError('โหลดประวัติรับของไม่สำเร็จ'));
  }, []);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipts-title"
    >
      <div className="modal-card receipts-card">
        <h3 id="receipts-title" className="modal-card__title">
          ประวัติรับของเข้า
        </h3>
        {error ? (
          <p className="form-card__error" role="alert">
            {error}
          </p>
        ) : !receipts ? (
          <p role="status">กำลังโหลด...</p>
        ) : receipts.length === 0 ? (
          <p>ยังไม่มีประวัติรับของ</p>
        ) : (
          <>
            <div className="categories-table-wrap">
              <table className="ingredients-master-table">
                <thead>
                  <tr>
                    <th>วันเวลา</th>
                    <th>วัตถุดิบ</th>
                    <th>จำนวน</th>
                    <th>ราคารวม</th>
                    <th>ต่อหน่วย</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {new Date(r.createdAt).toLocaleString('th-TH', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td>{r.name}</td>
                      <td>{formatAmount(r.quantity, r.unit)}</td>
                      <td>฿{r.totalCost.toLocaleString()}</td>
                      <td>
                        {formatUnitCost(r.totalCost / r.quantity)}/{r.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination {...footer} />
          </>
        )}
        <div className="modal-card__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose} autoFocus>
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}
