import { useState } from 'react';
import {
  baseUnit,
  formatAmount,
  formatUnitCost,
  toBaseAmount,
} from '../../lib/excel';
import type { Ingredient } from '../../types/recipe';

interface ReceiveModalProps {
  ingredient: Ingredient;
  onReceive: (quantity: number, totalCost: number) => Promise<void>;
  onClose: () => void;
}

export function ReceiveModal({ ingredient, onReceive, onClose }: ReceiveModalProps) {
  const units = ['g', 'kg', 'ml', 'L'].filter(
    (u) => baseUnit(u).unit === ingredient.unit
  );
  const [unit, setUnit] = useState(units[units.length - 1] ?? ingredient.unit);
  const [quantity, setQuantity] = useState('');
  const [totalCost, setTotalCost] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const amount = toBaseAmount(Number.parseFloat(quantity), unit);
  const cost = Number.parseFloat(totalCost);
  const valid = amount > 0 && cost >= 0;
  const nextStock = ingredient.stockQty + amount;
  const nextCost = (ingredient.stockQty * ingredient.unitCost + cost) / nextStock;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) {
      setError('กรุณากรอกจำนวนและราคารวมให้ถูกต้อง');
      return;
    }
    setSaving(true);
    try {
      await onReceive(amount, cost);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถรับของได้');
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receive-title"
    >
      <form className="modal-card" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <h3 id="receive-title" className="modal-card__title">
          รับของ: {ingredient.name}
        </h3>
        <div className="form-row-2">
          <div className="form-field">
            <label htmlFor="receive-qty" className="form-field__label">
              จำนวนที่รับ
            </label>
            <input
              id="receive-qty"
              type="number"
              step="any"
              min="0"
              autoFocus
              className="form-field__input"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="receive-unit" className="form-field__label">
              หน่วย
            </label>
            <select
              id="receive-unit"
              className="form-field__input"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            >
              {(units.length ? units : [ingredient.unit]).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="form-field">
          <label htmlFor="receive-cost" className="form-field__label">
            ราคารวมที่จ่าย (บาท)
          </label>
          <input
            id="receive-cost"
            type="number"
            step="any"
            min="0"
            className="form-field__input"
            value={totalCost}
            onChange={(e) => setTotalCost(e.target.value)}
          />
        </div>
        <p className="form-field__hint">
          คงเหลือ {formatAmount(ingredient.stockQty, ingredient.unit)} · ต้นทุน{' '}
          {formatUnitCost(ingredient.unitCost)}/{ingredient.unit}
          {valid && (
            <>
              <br />
              หลังรับ {formatAmount(nextStock, ingredient.unit)} · ต้นทุนเฉลี่ย{' '}
              {formatUnitCost(nextCost)}/{ingredient.unit}
            </>
          )}
        </p>
        {error && (
          <p className="form-card__error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-card__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            ยกเลิก
          </button>
          <button type="submit" className="btn btn--success" disabled={saving}>
            รับเข้าสต็อก
          </button>
        </div>
      </form>
    </div>
  );
}
