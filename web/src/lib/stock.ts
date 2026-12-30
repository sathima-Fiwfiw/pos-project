import { useEffect, useState } from 'react';
import type { Ingredient } from '../types/recipe';
import { api } from './api';

const CHANGED_EVENT = 'pos:ingredients-changed';

/** At or below the minimum set for it. No minimum, no warning. */
export const isLowStock = (ingredient: Ingredient) =>
  ingredient.minQty != null && ingredient.stockQty <= ingredient.minQty;

export const announceIngredients = (ingredients: Ingredient[]) =>
  window.dispatchEvent(new CustomEvent(CHANGED_EVENT, { detail: ingredients }));

/** How many ingredients are low, checked every 30 seconds because sales use stock up. */
export function useLowStockCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    const show = (ingredients: Ingredient[]) => {
      if (active) setCount(ingredients.filter(isLowStock).length);
    };
    const load = () =>
      api
        .get<Ingredient[]>('/ingredients')
        .then(show)
        // Keep the last count while the server cannot be reached.
        .catch(() => undefined);
    const changed = (event: Event) => show((event as CustomEvent<Ingredient[]>).detail);

    void load();
    const timer = window.setInterval(() => void load(), 30000);
    window.addEventListener(CHANGED_EVENT, changed);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(CHANGED_EVENT, changed);
    };
  }, []);

  return count;
}
