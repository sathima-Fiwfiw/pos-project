import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { announceIngredients } from '../../lib/stock';
import type {
  ImportedIngredientRow,
  ImportedRecipeRow,
} from '../../lib/excel';
import type { Ingredient, MenuRecipe, RecipeItem } from '../../types/recipe';
import type { ReceiptRow } from '../../lib/excel';
import { IngredientsTab } from './IngredientsTab';
import { RecipesTab } from './RecipesTab';
import './IngredientsRecipesPage.css';

interface IngredientsRecipesPageProps {
  activeTab: 'ingredients' | 'recipes';
  onChangeTab: (tab: 'ingredients' | 'recipes') => void;
  initialRecipeSku?: string | null;
  onTriggerSync: () => void;
}

export function IngredientsRecipesPage({
  activeTab,
  onChangeTab,
  initialRecipeSku,
  onTriggerSync,
}: IngredientsRecipesPageProps) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [recipes, setRecipes] = useState<MenuRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    onTriggerSync();
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [ingData, recData] = await Promise.all([
        api.get<Ingredient[]>('/ingredients'),
        api.get<MenuRecipe[]>('/recipes'),
      ]);
      setIngredients(ingData);
      setRecipes(recData);
      setSelectedRecipeId((prev) => {
        if (initialRecipeSku) {
          const matched = recData.find((r) => r.sku === initialRecipeSku);
          if (matched) return matched.id;
        }
        if (prev && recData.some((r) => r.id === prev)) return prev;
        return recData[0]?.id ?? '';
      });
    } catch {
      setLoadError(
        `เชื่อมต่อ Backend API (${api.baseUrl}) ไม่สำเร็จ กรุณารัน npm run start:dev ในโฟลเดอร์ backend`
      );
    } finally {
      setLoading(false);
    }
  }, [initialRecipeSku]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // The badge in the sidebar follows what was just saved here.
  useEffect(() => {
    if (!loading && !loadError) announceIngredients(ingredients);
  }, [ingredients, loading, loadError]);

  const handleSaveRecipeItems = async (
    recipeId: string,
    items: RecipeItem[]
  ) => {
    const target = recipes.find((r) => r.id === recipeId);
    try {
      const updated = await api.put<MenuRecipe[]>(`/recipes/${recipeId}`, {
        items,
      });
      setRecipes(updated);
      showToast(`บันทึกสูตร "${target?.name ?? ''}" ลงฐานข้อมูลแล้ว`);
    } catch {
      showToast('ไม่สามารถบันทึกสูตรอาหารได้');
    }
  };

  const handleSaveIngredient = async (
    ingredient: Ingredient,
    isNew: boolean
  ) => {
    const updated = isNew
      ? await api.post<Ingredient[]>('/ingredients', ingredient)
      : await api.patch<Ingredient[]>(`/ingredients/${ingredient.id}`, ingredient);
    setIngredients(updated);
    showToast(
      isNew
        ? `เพิ่มวัตถุดิบ "${ingredient.name}" ลงฐานข้อมูลแล้ว`
        : `บันทึกวัตถุดิบ "${ingredient.name}" แล้ว`
    );
  };

  const handleReceiveMany = async (rows: ReceiptRow[]) => {
    const updated = await api.post<Ingredient[]>('/ingredients/receive', {
      items: rows.map(({ ingredientId, quantity, totalCost }) => ({
        ingredientId,
        quantity,
        totalCost,
      })),
    });
    setIngredients(updated);
    showToast(`รับของเข้าสต็อก ${rows.length} รายการแล้ว`);
  };

  const handleReceiveIngredient = async (
    ingredient: Ingredient,
    quantity: number,
    totalCost: number
  ) => {
    const updated = await api.post<Ingredient[]>(
      `/ingredients/${ingredient.id}/receive`,
      { quantity, totalCost }
    );
    setIngredients(updated);
    showToast(`รับ "${ingredient.name}" เข้าสต็อกแล้ว`);
  };

  const handleDeleteIngredient = async (ingredient: Ingredient) => {
    try {
      const updated = await api.delete<Ingredient[]>(
        `/ingredients/${ingredient.id}`
      );
      setIngredients(updated);
      const recData = await api.get<MenuRecipe[]>('/recipes');
      setRecipes(recData);
      showToast(`ลบวัตถุดิบ "${ingredient.name}" แล้ว`);
    } catch {
      showToast('ไม่สามารถลบวัตถุดิบได้');
    }
  };

  const handleImportIngredients = async (items: ImportedIngredientRow[]) => {
    const res = await api.post<{
      created: number;
      updated: number;
      skipped: number;
      ingredients: Ingredient[];
    }>('/ingredients/import', { items });
    setIngredients(res.ingredients);
    const parts: string[] = [];
    if (res.created > 0) parts.push(`เพิ่มใหม่ ${res.created}`);
    if (res.updated > 0) parts.push(`อัปเดต ${res.updated}`);
    showToast(`นำเข้าวัตถุดิบสำเร็จ (${parts.join(', ') || '0'} รายการ)`);
  };

  const handleImportRecipes = async (items: ImportedRecipeRow[]) => {
    const res = await api.post<{
      updatedRecipes: number;
      missingProductsCount: number;
      missingIngredientsCount: number;
      recipes: MenuRecipe[];
    }>('/recipes/import', { items });
    setRecipes(res.recipes);
    const extras: string[] = [];
    if (res.missingProductsCount > 0) {
      extras.push(`ยังไม่พบเมนู ${res.missingProductsCount}`);
    }
    if (res.missingIngredientsCount > 0) {
      extras.push(`ยังไม่พบวัตถุดิบ ${res.missingIngredientsCount}`);
    }
    const suffix = extras.length > 0 ? ` (${extras.join(', ')})` : '';
    showToast(`นำเข้าสูตรอาหารสำเร็จ ${res.updatedRecipes} เมนู${suffix}`);
  };

  return (
    <div className="ir-page">
      {loadError && (
        <div className="api-error-banner" role="alert">
          <span>{loadError}</span>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => void fetchAll()}
          >
            ลองเชื่อมต่อใหม่
          </button>
        </div>
      )}

      <div className="ir-subbar">
        <div
          className="underline-tabs"
          role="tablist"
          aria-label="หมวดจัดการวัตถุดิบและสูตร"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ingredients'}
            className={`underline-tab ${
              activeTab === 'ingredients' ? 'underline-tab--active' : ''
            }`}
            onClick={() => onChangeTab('ingredients')}
          >
            วัตถุดิบ ({ingredients.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'recipes'}
            className={`underline-tab ${
              activeTab === 'recipes' ? 'underline-tab--active' : ''
            }`}
            onClick={() => onChangeTab('recipes')}
          >
            สูตรอาหาร ({recipes.length})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card loading-state" role="status">
          กำลังโหลดข้อมูลวัตถุดิบและสูตรอาหารจากฐานข้อมูล...
        </div>
      ) : activeTab === 'recipes' ? (
        <RecipesTab
          recipes={recipes}
          ingredients={ingredients}
          selectedRecipeId={selectedRecipeId}
          onSelectRecipeId={setSelectedRecipeId}
          onSaveRecipeItems={(id, items) => void handleSaveRecipeItems(id, items)}
          onImportRecipes={handleImportRecipes}
        />
      ) : (
        <IngredientsTab
          ingredients={ingredients}
          recipes={recipes}
          onSaveIngredient={handleSaveIngredient}
          onReceiveIngredient={handleReceiveIngredient}
          onReceiveMany={handleReceiveMany}
          onDeleteIngredient={handleDeleteIngredient}
          onImportIngredients={handleImportIngredients}
          onRefresh={() => void fetchAll()}
        />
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
