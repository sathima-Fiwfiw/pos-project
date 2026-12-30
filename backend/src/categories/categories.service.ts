import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 'P2002'
  );
}

export interface CreateCategoryInput {
  name: string;
  displayOrder?: number;
  badgeColor?: string;
  showOnTablet?: boolean;
  toKitchen?: boolean;
}

export interface UpdateCategoryInput {
  name?: string;
  displayOrder?: number;
  badgeColor?: string;
  showOnTablet?: boolean;
  toKitchen?: boolean;
}

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const rows = await this.prisma.category.findMany({
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { products: true } } },
    });

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      displayOrder: row.displayOrder,
      productCount: row._count.products,
      badgeColor: row.badgeColor,
      showOnTablet: row.showOnTablet,
      toKitchen: row.toKitchen,
      isActive: row.isActive,
    }));
  }

  async create(input: CreateCategoryInput) {
    const name = input.name?.trim();
    if (!name) throw new BadRequestException('กรุณากรอกชื่อหมวดหมู่สินค้า');

    const duplicate = await this.prisma.category.findUnique({ where: { name } });
    if (duplicate) {
      throw new ConflictException(`มีหมวดหมู่ชื่อ "${name}" อยู่แล้ว`);
    }

    const existing = await this.prisma.category.findMany({
      orderBy: { displayOrder: 'asc' },
    });
    const showOnTablet = input.showOnTablet ?? true;

    let created;
    try {
      created = await this.prisma.category.create({
        data: {
          name,
          displayOrder: existing.length + 1,
          badgeColor: input.badgeColor || '#EA580C',
          showOnTablet,
          isActive: showOnTablet,
          toKitchen: input.toKitchen ?? true,
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(`มีหมวดหมู่ชื่อ "${name}" อยู่แล้ว`);
      }
      throw err;
    }

    if (input.displayOrder && input.displayOrder <= existing.length) {
      const targetIndex = Math.max(0, input.displayOrder - 1);
      const ids = existing.map((c) => c.id);
      ids.splice(targetIndex, 0, created.id);
      await this.reorder(ids);
    }

    return this.findAll();
  }

  async update(id: string, input: UpdateCategoryInput) {
    const current = await this.prisma.category.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('ไม่พบหมวดหมู่สินค้า');

    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new BadRequestException('กรุณากรอกชื่อหมวดหมู่สินค้า');

    if (name !== current.name) {
      const duplicate = await this.prisma.category.findUnique({ where: { name } });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException(`มีหมวดหมู่ชื่อ "${name}" อยู่แล้ว`);
      }
    }

    const showOnTablet = input.showOnTablet ?? current.showOnTablet;

    try {
      await this.prisma.category.update({
        where: { id },
        data: {
          name,
          badgeColor: input.badgeColor ?? current.badgeColor,
          toKitchen: input.toKitchen ?? current.toKitchen,
          showOnTablet,
          isActive: showOnTablet,
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(`มีหมวดหมู่ชื่อ "${name}" อยู่แล้ว`);
      }
      throw err;
    }

    if (
      input.displayOrder !== undefined &&
      input.displayOrder !== current.displayOrder
    ) {
      const all = await this.prisma.category.findMany({
        orderBy: { displayOrder: 'asc' },
      });
      const others = all.filter((c) => c.id !== id).map((c) => c.id);
      const targetIndex = Math.max(
        0,
        Math.min(input.displayOrder - 1, others.length),
      );
      others.splice(targetIndex, 0, id);
      await this.reorder(others);
    }

    return this.findAll();
  }

  async reorder(orderedIds: string[]) {
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      throw new BadRequestException('orderedIds is required');
    }

    await this.prisma.$transaction(
      orderedIds.map((catId, index) =>
        this.prisma.category.update({
          where: { id: catId },
          data: { displayOrder: index + 1 },
        }),
      ),
    );

    return this.findAll();
  }

  async remove(id: string) {
    const existing = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!existing) throw new NotFoundException('ไม่พบหมวดหมู่สินค้า');

    const linkedProducts = existing._count?.products ?? 0;
    if (linkedProducts > 0) {
      throw new ConflictException(
        `ไม่สามารถลบหมวดหมู่ "${existing.name}" ได้ เนื่องจากยังมีสินค้าอยู่ ${linkedProducts} รายการ กรุณาย้ายหรือลบสินค้าออกก่อน`,
      );
    }

    await this.prisma.category.delete({ where: { id } });

    const remaining = await this.prisma.category.findMany({
      orderBy: { displayOrder: 'asc' },
    });
    if (remaining.length > 0) {
      await this.reorder(remaining.map((c) => c.id));
    }

    return this.findAll();
  }
}
