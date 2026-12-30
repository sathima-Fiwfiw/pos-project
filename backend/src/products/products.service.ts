import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UploadsService } from '../uploads/uploads.service.js';

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 'P2002'
  );
}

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
  price?: number | null;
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
    if (typeof input.price !== 'number' || !Number.isFinite(input.price) || input.price < 0) {
      throw new BadRequestException('กรุณากรอกราคาขายให้ถูกต้อง (ต้องไม่ติดลบ)');
    }

    const duplicateSku = await this.prisma.product.findUnique({ where: { sku } });
    if (duplicateSku) {
      throw new ConflictException(`มีรหัส SKU "${sku}" อยู่แล้ว`);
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

    try {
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
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(`มีรหัส SKU "${sku}" อยู่แล้ว`);
      }
      throw err;
    }

    return this.findAll();
  }

  async update(id: string, input: UpdateProductInput) {
    const current = await this.prisma.product.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('ไม่พบสินค้า');

    const nextName = input.name !== undefined ? input.name.trim() : current.name;
    if (!nextName) throw new BadRequestException('กรุณากรอกชื่อสินค้า');

    const nextSku =
      input.sku !== undefined ? input.sku.trim().toUpperCase() : current.sku;
    if (!nextSku) throw new BadRequestException('กรุณากรอกรหัส SKU');

    if (input.price !== undefined) {
      if (
        typeof input.price !== 'number' ||
        !Number.isFinite(input.price) ||
        input.price < 0
      ) {
        throw new BadRequestException('กรุณากรอกราคาขายให้ถูกต้อง (ต้องไม่ติดลบ)');
      }
    }

    if (nextSku !== current.sku) {
      const duplicateSku = await this.prisma.product.findUnique({
        where: { sku: nextSku },
      });
      if (duplicateSku && duplicateSku.id !== id) {
        throw new ConflictException(`มีรหัส SKU "${nextSku}" อยู่แล้ว`);
      }
    }

    let categoryId = current.categoryId;
    if (input.category !== undefined) {
      const cat = await this.prisma.category.findUnique({
        where: { name: input.category },
      });
      categoryId = cat?.id ?? null;
    }

    const isAvailable = input.isAvailable ?? current.isAvailable;
    const nextImageUrl = this.normalizeImageUrl(input.imageUrl, nextSku);

    if (
      nextImageUrl !== undefined &&
      current.imageUrl &&
      current.imageUrl !== nextImageUrl
    ) {
      this.uploadsService.deleteLocalProductImage(current.imageUrl);
    }

    try {
      await this.prisma.product.update({
        where: { id },
        data: {
          name: nextName,
          sku: nextSku,
          price: input.price ?? current.price,
          isAvailable,
          stockMode: isAvailable ? 'ตัดสต็อกตามสูตร' : 'ปิดขายชั่วคราว',
          imageUrl: nextImageUrl !== undefined ? nextImageUrl : current.imageUrl,
          categoryId,
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(`มีรหัส SKU "${nextSku}" อยู่แล้ว`);
      }
      throw err;
    }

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
      // A blank cell is "no price", not zero: Number('') is 0.
      const hasPrice =
        raw.price !== undefined && raw.price !== null && String(raw.price).trim() !== '';
      const parsedPrice = hasPrice ? Number(raw.price) : undefined;
      if (
        !name ||
        (hasPrice && (!Number.isFinite(parsedPrice) || (parsedPrice ?? -1) < 0))
      ) {
        skipped++;
        continue;
      }

      const categoryName = raw.category?.trim();
      let explicitCategoryId: string | null = null;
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
        explicitCategoryId = cat.id;
      }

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
        // When updating an existing product, blank price/status/category in Excel must NOT wipe existing values.
        const nextPrice = hasPrice ? (parsedPrice as number) : target.price;
        const nextIsAvailable =
          raw.isAvailable !== undefined ? raw.isAvailable : target.isAvailable;

        const saved = await this.prisma.product.update({
          where: { id: target.id },
          data: {
            name,
            price: nextPrice,
            isAvailable: nextIsAvailable,
            stockMode: nextIsAvailable ? target.stockMode : 'ปิดขายชั่วคราว',
            categoryId: explicitCategoryId ?? target.categoryId,
            ...(categoryName ? { iconBg: theme.bg, iconColor: theme.color } : {}),
          },
        });
        productBySku.set(saved.sku.toUpperCase(), saved);
        productByName.set(saved.name.trim().toLowerCase(), saved);
        updated++;
      } else {
        const sku = rawSku || generateSku();
        usedSkus.add(sku);
        const initialPrice = hasPrice ? (parsedPrice as number) : 0;
        const initialAvailable = hasPrice ? (raw.isAvailable ?? true) : false;
        const saved = await this.prisma.product.create({
          data: {
            name,
            sku,
            price: initialPrice,
            isAvailable: initialAvailable,
            stockMode: initialAvailable ? 'ขายหน้าร้าน' : 'ปิดขายชั่วคราว',
            iconBg: theme.bg,
            iconColor: theme.color,
            categoryId: explicitCategoryId ?? existingCategories[0]?.id ?? null,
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
