import { rankMenus, type CountedSale } from '../../lib/bestSellers';

const TOP = 20;

export function BestSellers({ sales }: { sales: CountedSale[] }) {
  const ranked = rankMenus(sales).slice(0, TOP);

  return (
    <section className="card" aria-label="รายงานเมนูขายดี">
      <div className="categories-table-wrap">
        <table className="sales-table">
          <thead>
            <tr>
              <th>อันดับ</th>
              <th>เมนู</th>
              <th className="num-col">จำนวนที่ขาย</th>
              <th className="num-col">ยอดก่อนส่วนลด</th>
            </tr>
          </thead>
          <tbody>
            {ranked.length === 0 ? (
              <tr>
                <td colSpan={4} className="categories-table__empty">
                  ไม่มีเมนูที่ขายในช่วงวันที่เลือก
                </td>
              </tr>
            ) : (
              ranked.map(({ name, qty, amount }, i) => (
                <tr key={name}>
                  <td>{i + 1}</td>
                  <td>{name}</td>
                  <td className="num-col">{qty.toLocaleString()}</td>
                  <td className="num-col">฿{amount.toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
