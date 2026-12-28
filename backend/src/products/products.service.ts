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
}
