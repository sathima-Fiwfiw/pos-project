import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface SaveIngredientInput {
  name: string;
  unit?: string;
  unitCost?: number;
  stockQty?: number;
  isActive?: boolean;
}

@Injectable()
export class IngredientsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const rows = await this.prisma.ingredient.findMany({
      orderBy: [{ createdAt: 'asc' }],
    });

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      unit: row.unit,
      unitCost: row.unitCost,
      stockQty: row.stockQty,
      isActive: row.isActive,
    }));
  }

  async create(input: SaveIngredientInput) {
    const name = input.name?.trim();
    if (!name) throw new BadRequestException('กรุณากรอกชื่อวัตถุดิบ');

    await this.prisma.ingredient.create({
      data: {
        name,
        unit: input.unit || 'g',
        unitCost: input.unitCost ?? 0,
        stockQty: input.stockQty ?? 0,
        isActive: input.isActive ?? true,
      },
    });

    return this.findAll();
  }

  async update(id: string, input: Partial<SaveIngredientInput>) {
    const current = await this.prisma.ingredient.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('ไม่พบวัตถุดิบ');

    await this.prisma.ingredient.update({
      where: { id },
      data: {
        name: input.name !== undefined ? input.name.trim() : current.name,
        unit: input.unit ?? current.unit,
        unitCost: input.unitCost ?? current.unitCost,
        stockQty: input.stockQty ?? current.stockQty,
        isActive: input.isActive ?? current.isActive,
      },
    });

    return this.findAll();
  }

  async remove(id: string) {
    const current = await this.prisma.ingredient.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('ไม่พบวัตถุดิบ');

    await this.prisma.ingredient.delete({ where: { id } });
    return this.findAll();
  }

  async importBulk(items: SaveIngredientInput[]) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException('ไม่พบรายการวัตถุดิบสำหรับนำเข้า');
    }

    const existing = await this.prisma.ingredient.findMany({
      select: { id: true, name: true },
    });
    const existingByName = new Map(existing.map((i) => [i.name.trim(), i.id]));

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const raw of items) {
      const name = raw.name?.trim();
      const unitCost = Number(raw.unitCost ?? 0);
      const stockQty = Number(raw.stockQty ?? 0);
      if (!name || Number.isNaN(unitCost) || unitCost < 0) {
        skipped++;
        continue;
      }

      const unit = raw.unit?.trim() || 'g';
      const safeStock = Number.isNaN(stockQty) || stockQty < 0 ? 0 : stockQty;
      const existingId = existingByName.get(name);

      if (existingId) {
        await this.prisma.ingredient.update({
          where: { id: existingId },
          data: { unit, unitCost, stockQty: safeStock, isActive: true },
        });
        updated++;
      } else {
        const saved = await this.prisma.ingredient.create({
          data: {
            name,
            unit,
            unitCost,
            stockQty: safeStock,
            isActive: true,
          },
        });
        existingByName.set(name, saved.id);
        created++;
      }
    }

    return {
      created,
      updated,
      skipped,
      ingredients: await this.findAll(),
    };
  }
}
