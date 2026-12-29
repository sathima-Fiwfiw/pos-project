import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UploadsService } from '../uploads/uploads.service.js';

export interface CreateProductInput {
  name: string;
  sku: string;
  category: string;
  price: number;
  isAvailable?: boolean;
  imageUrl?: string | null;
}

export interface UpdateProductInput {
  name?: string;
  sku?: string;
  category?: string;
  price?: number;
  isAvailable?: boolean;
  imageUrl?: string | null;
}

export interface BulkImportProductInput {
  name: string;
  sku?: string;
  category?: string;
  price: number;
  isAvailable?: boolean;
}

const CATEGORY_ICON_THEMES: Record<string, { bg: string; color: string }> = {
  ก๋วยเตี๋ยว: { bg: '#FFF7ED', color: '#C2410C' },
  เกาเหลา: { bg: '#FEF3C7', color: '#B45309' },
  เครื่องดื่ม: { bg: '#FEF3C7', color: '#B45309' },
  ชานมไข่มุก: { bg: '#FFEDD5', color: '#C2410C' },
  อาหารจานเดียว: { bg: '#ECFDF5', color: '#047857' },
  ของทานเล่น: { bg: '#F0F9FF', color: '#0369A1' },
  ของหวาน: { bg: '#FFF1F2', color: '#BE123C' },
};

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
  ) {}

  private normalizeImageUrl(
    imageUrl?: string | null,
    sku?: string,
  ): string | null | undefined {
    if (imageUrl === undefined) return undefined;
    if (!imageUrl) return null;
    if (imageUrl.startsWith('data:image/')) {
      return this.uploadsService.saveProductImageFromDataUrl(
        imageUrl,
        sku ?? 'product',
      );
    }
    return imageUrl;
  }

  async findAll() {
    const rows = await this.prisma.product.findMany({
      orderBy: [{ createdAt: 'asc' }],
      include: {
        category: true,
        recipeItems: {
          include: { ingredient: true },
        },
      },
    });

    return rows.map((row) => {
      const recipeCost = row.recipeItems.reduce(
        (sum, item) => sum + item.quantity * item.ingredient.unitCost,
        0,
      );

      return {
        id: row.id,
        name: row.name,
        sku: row.sku,
        category: row.category?.name ?? 'ไม่ระบุหมวดหมู่',
        categoryId: row.categoryId,
        price: row.price,
        isAvailable: row.isAvailable,
        stockMode: row.isAvailable
          ? row.recipeItems.length > 0
            ? 'ตัดสต็อกตามสูตร'
            : 'ขายหน้าร้าน'
          : 'ปิดขายชั่วคราว',
        recipeCost: Math.round(recipeCost * 100) / 100,
        iconBg: row.iconBg,
        iconColor: row.iconColor,
        imageUrl: row.imageUrl ?? null,
      };
    });
  }

  async create(input: CreateProductInput) {
    const name = input.name?.trim();
    const sku = input.sku?.trim().toUpperCase();
    if (!name) throw new BadRequestException('กรุณากรอกชื่อสินค้า');
    if (!sku) throw new BadRequestException('กรุณากรอกรหัส SKU');
    if (typeof input.price !== 'number' || Number.isNaN(input.price) || input.price < 0) {
      throw new BadRequestException('กรุณากรอกราคาขายให้ถูกต้อง');
    }

    const category = input.category
      ? await this.prisma.category.findUnique({ where: { name: input.category } })
      : null;

    const theme = CATEGORY_ICON_THEMES[input.category] ?? {
      bg: '#FFF7ED',
      color: '#C2410C',
    };
    const isAvailable = input.isAvailable ?? true;

    const savedImageUrl = this.normalizeImageUrl(input.imageUrl, sku) ?? null;

    await this.prisma.product.create({
      data: {
        name,
        sku,
        price: input.price,
        isAvailable,
        stockMode: isAvailable ? 'ขายหน้าร้าน' : 'ปิดขายชั่วคราว',
        iconBg: theme.bg,
        iconColor: theme.color,
        imageUrl: savedImageUrl,
        categoryId: category?.id ?? null,
      },
    });

    return this.findAll();
  }

  async update(id: string, input: UpdateProductInput) {
    const current = await this.prisma.product.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('ไม่พบสินค้า');

    let categoryId = current.categoryId;
    if (input.category !== undefined) {
      const cat = await this.prisma.category.findUnique({
        where: { name: input.category },
      });
      categoryId = cat?.id ?? null;
    }

    const isAvailable = input.isAvailable ?? current.isAvailable;
    const nextImageUrl = this.normalizeImageUrl(
      input.imageUrl,
      input.sku ?? current.sku,
    );

    if (
      nextImageUrl !== undefined &&
      current.imageUrl &&
      current.imageUrl !== nextImageUrl
    ) {
      this.uploadsService.deleteLocalProductImage(current.imageUrl);
    }

    await this.prisma.product.update({
      where: { id },
      data: {
        name: input.name !== undefined ? input.name.trim() : current.name,
        sku: input.sku !== undefined ? input.sku.trim().toUpperCase() : current.sku,
        price: input.price ?? current.price,
        isAvailable,
        stockMode: isAvailable ? 'ตัดสต็อกตามสูตร' : 'ปิดขายชั่วคราว',
        imageUrl: nextImageUrl !== undefined ? nextImageUrl : current.imageUrl,
        categoryId,
      },
    });

    return this.findAll();
  }

  async remove(id: string) {
    const current = await this.prisma.product.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('ไม่พบสินค้า');
    this.uploadsService.deleteLocalProductImage(current.imageUrl);
    await this.prisma.product.delete({ where: { id } });
    return this.findAll();
  }

  async importBulk(items: BulkImportProductInput[]) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException('ไม่พบรายการสินค้าสำหรับนำเข้า');
    }

    const existingCategories = await this.prisma.category.findMany({
      orderBy: { displayOrder: 'asc' },
    });
    const categoryMap = new Map(existingCategories.map((c) => [c.name, c]));
    let nextOrder = existingCategories.length + 1;

    const existingProducts = await this.prisma.product.findMany();
    const productBySku = new Map(existingProducts.map((p) => [p.sku.toUpperCase(), p]));
    const productByName = new Map(
      existingProducts.map((p) => [p.name.trim().toLowerCase(), p]),
    );
    const usedSkus = new Set(existingProducts.map((p) => p.sku.toUpperCase()));

    let autoSeq = 1;
    const generateSku = () => {
      while (true) {
        const candidate = `IMP-${String(autoSeq++).padStart(3, '0')}`;
        if (!usedSkus.has(candidate)) {
          usedSkus.add(candidate);
          return candidate;
        }
      }
    };

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const raw of items) {
      const name = raw.name?.trim();
      const price = Number(raw.price);
      if (!name || Number.isNaN(price) || price < 0) {
        skipped++;
        continue;
      }

      const categoryName = raw.category?.trim();
      let categoryId: string | null = null;
      if (categoryName) {
        let cat = categoryMap.get(categoryName);
        if (!cat) {
          cat = await this.prisma.category.create({
            data: {
              name: categoryName,
              displayOrder: nextOrder++,
              badgeColor: '#EA580C',
              showOnTablet: true,
              isActive: true,
            },
          });
          categoryMap.set(categoryName, cat);
        }
        categoryId = cat.id;
      } else if (existingCategories[0]) {
        categoryId = existingCategories[0].id;
      }

      const isAvailable = raw.isAvailable ?? true;
      const theme = (categoryName && CATEGORY_ICON_THEMES[categoryName]) || {
        bg: '#FFF7ED',
        color: '#C2410C',
      };

      const rawSku = raw.sku?.trim().toUpperCase();
      const existingBySku = rawSku ? productBySku.get(rawSku) : undefined;
      const existingByName = !rawSku
        ? productByName.get(name.toLowerCase())
        : undefined;
      const target = existingBySku ?? existingByName;

      if (target) {
        const saved = await this.prisma.product.update({
          where: { id: target.id },
          data: {
            name,
            price,
            isAvailable,
            stockMode: isAvailable ? target.stockMode : 'ปิดขายชั่วคราว',
            categoryId: categoryId ?? target.categoryId,
            iconBg: theme.bg,
            iconColor: theme.color,
          },
        });
        productBySku.set(saved.sku.toUpperCase(), saved);
        productByName.set(saved.name.trim().toLowerCase(), saved);
        updated++;
      } else {
        const sku = rawSku || generateSku();
        usedSkus.add(sku);
        const saved = await this.prisma.product.create({
          data: {
            name,
            sku,
            price,
            isAvailable,
            stockMode: isAvailable ? 'ขายหน้าร้าน' : 'ปิดขายชั่วคราว',
            iconBg: theme.bg,
            iconColor: theme.color,
            categoryId,
          },
        });
        productBySku.set(saved.sku.toUpperCase(), saved);
        productByName.set(saved.name.trim().toLowerCase(), saved);
        created++;
      }
    }

    return {
      created,
      updated,
      skipped,
      products: await this.findAll(),
    };
  }
}
