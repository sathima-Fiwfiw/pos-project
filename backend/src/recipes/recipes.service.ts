import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface RecipeItemInput {
  ingredientId: string;
  quantity: number;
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
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) throw new NotFoundException('ไม่พบเมนูสินค้า');

    const cleanItems = (items ?? []).filter(
      (item) => item.ingredientId && item.quantity >= 0,
    );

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
}
