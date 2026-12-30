import { useEffect, useRef, useState } from 'react';
import { toLocalDateKey } from '../../lib/date';

// Days are 'YYYY-MM-DD' keys, so they compare as strings. null means every day.
export type DateRange = { from: string; to: string } | null;

const fromKey = (key: string) => new Date(`${key}T00:00:00`);
const between = (a: string, b: string) =>
  a <= b ? { from: a, to: b } : { from: b, to: a };
const show = (key: string) =>
  fromKey(key).toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

export function DateRangePicker({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
}) {
  const today = toLocalDateKey(Date.now());
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => fromKey(value?.to ?? today));
  const [pick, setPick] = useState<{ anchor: string; over: string } | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const select = (range: DateRange) => {
    onChange(range);
    setPick(null);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const year = month.getFullYear();
  const index = month.getMonth();
  const days = Array.from(
    { length: new Date(year, index + 1, 0).getDate() },
    (_, i) => toLocalDateKey(new Date(year, index, i + 1).getTime())
  );
  const shown = pick ? between(pick.anchor, pick.over) : value;
  const now = fromKey(today);
  const presets: [string, DateRange][] = [
    ['วันนี้', { from: today, to: today }],
    [
      '7 วันล่าสุด',
      {
        from: toLocalDateKey(
          new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime()
        ),
        to: today,
      },
    ],
    ['เดือนนี้', { from: `${today.slice(0, 7)}-01`, to: today }],
    ['ทุกวัน', null],
  ];
  const label = !value
    ? 'ทุกวัน'
    : value.from !== value.to
      ? `${show(value.from)} – ${show(value.to)}`
      : value.from === today
        ? `วันนี้ · ${show(today)}`
        : show(value.from);

  return (
    <div className="date-range" ref={root}>
      <button
        type="button"
        className="filter-select date-range__trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setMonth(fromKey(value?.to ?? today));
          setPick(null);
          setOpen(!open);
        }}
      >
        {label}
      </button>

      {open && (
        <div className="card date-range__popover" role="dialog" aria-label="เลือกช่วงวันที่">
          <div className="date-range__presets">
            {presets.map(([name, range]) => (
              <button
                key={name}
                type="button"
                className="btn btn--secondary"
                onClick={() => select(range)}
              >
                {name}
              </button>
            ))}
          </div>

          <div className="date-range__head">
            <button
              type="button"
              className="btn btn--secondary"
              aria-label="เดือนก่อนหน้า"
              onClick={() => setMonth(new Date(year, index - 1, 1))}
            >
              ‹
            </button>
            <strong aria-live="polite">
              {month.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}
            </strong>
            <button
              type="button"
              className="btn btn--secondary"
              aria-label="เดือนถัดไป"
              disabled={toLocalDateKey(new Date(year, index + 1, 1).getTime()) > today}
              onClick={() => setMonth(new Date(year, index + 1, 1))}
            >
              ›
            </button>
          </div>

          <div className="date-range__grid">
            {WEEKDAYS.map((day) => (
              <span key={day} className="date-range__weekday">
                {day}
              </span>
            ))}
            {days.map((key, i) => {
              const inside = !!shown && key >= shown.from && key <= shown.to;
              const edge = inside && (key === shown.from || key === shown.to);
              return (
                <button
                  key={key}
                  type="button"
                  className={`date-range__day ${inside ? 'date-range__day--in' : ''} ${
                    edge ? 'date-range__day--edge' : ''
                  }`}
                  style={i === 0 ? { gridColumnStart: fromKey(key).getDay() + 1 } : undefined}
                  disabled={key > today}
                  aria-label={show(key)}
                  aria-pressed={inside}
                  onPointerEnter={() => {
                    if (pick) setPick({ ...pick, over: key });
                  }}
                  onFocus={() => {
                    if (pick) setPick({ ...pick, over: key });
                  }}
                  // First click starts the range, the second ends it.
                  onClick={() => {
                    if (pick) select(between(pick.anchor, key));
                    else setPick({ anchor: key, over: key });
                  }}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>

          <p className="date-range__hint">{pick
              ? 'เลื่อนเมาส์ไปวันสุดท้าย แล้วคลิก (คลิกวันเดิมเพื่อเลือกวันเดียว)'
              : 'คลิกวันเริ่มต้น'}</p>
        </div>
      )}
    </div>
  );
}
