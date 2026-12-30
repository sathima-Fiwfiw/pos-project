import './Pagination.css';

interface PaginationProps {
  shown: number;
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}

export function Pagination({
  shown,
  total,
  page,
  totalPages,
  pageSize,
  onPage,
  onPageSize,
}: PaginationProps) {
  return (
    <div className="categories-table-card__footer">
      <div className="pagination">
        <span>
          แสดง {shown} จาก {total} รายการ
        </span>
        <span aria-hidden="true">•</span>
        <select
          className="page-size-select"
          aria-label="จำนวนรายการต่อหน้า"
          value={pageSize}
          onChange={(e) => onPageSize(Number(e.target.value))}
        >
          <option value={10}>10 / หน้า</option>
          <option value={25}>25 / หน้า</option>
          <option value={50}>50 / หน้า</option>
        </select>
      </div>
      <div className="pagination">
        <span>
          หน้า {page} / {totalPages}
        </span>
        <span aria-hidden="true">•</span>
        <button
          type="button"
          className="pagination__btn"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          ก่อนหน้า
        </button>
        <span aria-hidden="true">|</span>
        <button
          type="button"
          className="pagination__btn"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          ถัดไป →
        </button>
      </div>
    </div>
  );
}
