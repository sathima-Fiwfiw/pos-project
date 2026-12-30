import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface RecipeItemInput {
  ingredientId: string;
  quantity: number;
}

export interface ImportRecipeIngredientInput {
  name: string;
  quantity: number;
  unit?: string;
}

export interface ImportRecipeInput {
  productName: string;
  ingredients: ImportRecipeIngredientInput[];
}

function normalizeUnitLookup(raw?: string): string {
  const value = (raw ?? '').trim();
  if (!value) return '';
  const lower = value.toLowerCase();
  if (lower === 'กรัม' || lower === 'g' || lower === 'กรัม (g)') return 'g';
  if (lower === 'กิโลกรัม' || lower === 'กก.' || lower === 'kg') return 'kg';
  if (lower === 'มิลลิลิตร' || lower === 'มล.' || lower === 'ml') return 'ml';
  if (lower === 'ลิตร' || lower === 'l') return 'L';
  return value;
}

@Injectable()
export class RecipesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const products = await this.prisma.product.findMany({
      orderBy: [{ createdAt: 'asc' }],
      include: {
        category: true,
        recipeItems: true,
      },
    });

    return products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category?.name ?? 'ทั่วไป',
      sellingPrice: p.price,
      unitLabel: p.unitLabel,
      isActive: p.isAvailable,
      items: p.recipeItems.map((ri) => ({
        ingredientId: ri.ingredientId,
        quantity: ri.quantity,
      })),
    }));
  }

  async replaceRecipe(productId: string, items: RecipeItemInput[]) {
    // An empty list clears the recipe on purpose; a missing one must not.
    if (
      !Array.isArray(items) ||
      !items.every((item) => typeof item?.ingredientId === 'string' && item.ingredientId)
    ) {
      throw new BadRequestException('รายการวัตถุดิบในสูตรไม่ถูกต้อง');
    }

    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) throw new NotFoundException('ไม่พบเมนูสินค้า');

    const cleanItems = items.filter(
      (item) => Number.isFinite(item.quantity) && item.quantity >= 0,
    );

    const ids = cleanItems.map((item) => item.ingredientId);
    const known = await this.prisma.ingredient.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    // Also catches the same ingredient listed twice.
    if (known.length !== ids.length) {
      throw new BadRequestException('มีวัตถุดิบที่ไม่พบหรือซ้ำกันในสูตร');
    }

    await this.prisma.$transaction([
      this.prisma.recipeItem.deleteMany({ where: { productId } }),
      ...(cleanItems.length > 0
        ? [
            this.prisma.recipeItem.createMany({
              data: cleanItems.map((item) => ({
                productId,
                ingredientId: item.ingredientId,
                quantity: item.quantity,
              })),
            }),
          ]
        : []),
    ]);

    return this.findAll();
  }

  async importBulk(items: ImportRecipeInput[]) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException('ไม่พบรายการสูตรอาหารสำหรับนำเข้า');
    }

    const [products, ingredients] = await Promise.all([
      this.prisma.product.findMany({ select: { id: true, name: true } }),
      this.prisma.ingredient.findMany({
        select: { id: true, name: true, unit: true },
      }),
    ]);

    const productByName = new Map(
      products.map((p) => [p.name.trim().toLowerCase(), p.id]),
    );
    const ingredientByName = new Map(
      ingredients.map((i) => [i.name.trim().toLowerCase(), i.id]),
    );
    // Secondary lookup by "baseName||unit" for disambiguated ingredients like "ข้าวสวย (g)"
    const ingredientByBaseAndUnit = new Map<string, string>();
    for (const ing of ingredients) {
      const match = /^(.+?)\s*\((.+)\)$/.exec(ing.name.trim());
      if (match) {
        const base = match[1].trim().toLowerCase();
        const unit = normalizeUnitLookup(match[2]).toLowerCase();
        ingredientByBaseAndUnit.set(`${base}||${unit}`, ing.id);
      }
      ingredientByBaseAndUnit.set(
        `${ing.name.trim().toLowerCase()}||${normalizeUnitLookup(ing.unit).toLowerCase()}`,
        ing.id,
      );
    }

    let updatedRecipes = 0;
    const missingProducts: string[] = [];
    const missingIngredientSet = new Set<string>();

    for (const entry of items) {
      const productName = entry.productName?.trim();
      if (!productName) continue;

      const productId = productByName.get(productName.toLowerCase());
      if (!productId) {
        missingProducts.push(productName);
        continue;
      }

      const qtyByIngredientId = new Map<string, number>();

      for (const ing of entry.ingredients ?? []) {
        const rawName = ing.name?.trim();
        const quantity = Number(ing.quantity);
        if (!rawName || Number.isNaN(quantity) || quantity <= 0) continue;

        const normUnit = normalizeUnitLookup(ing.unit);
        const lowerName = rawName.toLowerCase();

        const ingredientId =
          (normUnit
            ? ingredientByBaseAndUnit.get(
                `${lowerName}||${normUnit.toLowerCase()}`,
              )
            : undefined) ??
          (normUnit
            ? ingredientByName.get(`${lowerName} (${normUnit.toLowerCase()})`)
            : undefined) ??
          ingredientByName.get(lowerName);

        if (!ingredientId) {
          missingIngredientSet.add(rawName);
          continue;
        }

        qtyByIngredientId.set(
          ingredientId,
          (qtyByIngredientId.get(ingredientId) ?? 0) + quantity,
        );
      }

      if (qtyByIngredientId.size === 0) continue;

      const rows = Array.from(qtyByIngredientId.entries()).map(
        ([ingredientId, quantity]) => ({
          productId,
          ingredientId,
          quantity: Math.round(quantity * 10000) / 10000,
        }),
      );

      await this.prisma.$transaction([
        this.prisma.recipeItem.deleteMany({ where: { productId } }),
        this.prisma.recipeItem.createMany({ data: rows }),
      ]);
      updatedRecipes++;
    }

    return {
      updatedRecipes,
      missingProductsCount: missingProducts.length,
      missingIngredientsCount: missingIngredientSet.size,
      missingProducts: missingProducts.slice(0, 10),
      missingIngredients: Array.from(missingIngredientSet).slice(0, 10),
      recipes: await this.findAll(),
    };
  }
}
