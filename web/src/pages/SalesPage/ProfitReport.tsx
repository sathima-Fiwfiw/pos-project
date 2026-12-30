import { useMemo } from 'react';
import { summarizeProfit, type SaleLine } from '../../lib/profit';

const baht = (value: number) => `฿${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const percent = (part: number, whole: number) =>
  whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : '—';

/** Gross profit of the bills in the chosen dates. */
export function ProfitReport({ sales }: { sales: { voided?: unknown; lines?: SaleLine[] }[] }) {
  const report = useMemo(() => summarizeProfit(sales), [sales]);
  const figures = [
    { label: 'ยอดขายที่มีต้นทุน', value: baht(report.costedRevenue) },
    { label: 'ต้นทุนตามสูตร', value: baht(report.cost) },
    {
      label: `กำไรขั้นต้น (${percent(report.profit, report.costedRevenue)})`,
      value: baht(report.profit),
    },
    { label: 'ยอดขายที่ยังไม่มีต้นทุน', value: baht(report.uncostedRevenue) },
  ];

  return (
    <section className="card profit-card" aria-label="รายงานกำไร">
      <h2 className="profit-card__title">กำไรขั้นต้น</h2>
      <p className="profit-card__note">
        คิดเฉพาะรายการที่มีต้นทุน ยังไม่หักค่าเช่า ค่าแรง และค่าใช้จ่ายอื่น
        รายการที่ไม่มีสูตร หรือขายก่อนเริ่มเก็บต้นทุน จะไม่นับในกำไร
      </p>

      <dl className="profit-figures">
        {figures.map((figure) => (
          <div key={figure.label} className="profit-figure">
            <dt>{figure.label}</dt>
            <dd>{figure.value}</dd>
          </div>
        ))}
      </dl>

      {report.menus.length > 0 && (
        <div className="categories-table-wrap">
          <table className="sales-table">
            <thead>
              <tr>
                <th>เมนู</th>
                <th className="num-col">จำนวน</th>
                <th className="num-col">ยอดขาย</th>
                <th className="num-col">ต้นทุน</th>
                <th className="num-col">กำไร</th>
                <th className="num-col">% กำไร</th>
              </tr>
            </thead>
            <tbody>
              {report.menus.map((menu) => {
                const known = menu.costedRevenue > 0 || menu.cost > 0;
                // Some of this menu's sales have no cost, so its profit covers only the rest.
                const partial = known && menu.revenue - menu.costedRevenue > 0.01;
                return (
                  <tr key={menu.name}>
                    <td>
                      {menu.name}
                      {partial && <span className="profit-tag">ต้นทุนไม่ครบ</span>}
                    </td>
                    <td className="num-col">
                      {menu.qty.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </td>
                    <td className="num-col">{baht(menu.revenue)}</td>
                    {known ? (
                      <>
                        <td className="num-col">{baht(menu.cost)}</td>
                        <td className="num-col">{baht(menu.costedRevenue - menu.cost)}</td>
                        <td className="num-col">
                          {percent(menu.costedRevenue - menu.cost, menu.costedRevenue)}
                        </td>
                      </>
                    ) : (
                      <td className="num-col" colSpan={3}>
                        <span className="profit-tag">ยังไม่มีต้นทุน</span>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
