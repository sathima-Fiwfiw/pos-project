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

export interface SaveIngredientInput {
  name: string;
  unit?: string;
  unitCost?: number;
  stockQty?: number | null;
  // null clears the warning level; leaving it out keeps the current one.
  minQty?: number | null;
  isActive?: boolean;
}

export interface ReceiveLine {
  ingredientId?: string;
  quantity?: number;
  totalCost?: number;
}

function checkMinQty(value: unknown) {
  if (value === undefined || value === null) return;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new BadRequestException('สต็อกขั้นต่ำต้องไม่ติดลบ');
  }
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
      minQty: row.minQty,
      isActive: row.isActive,
    }));
  }

  async create(input: SaveIngredientInput) {
    const name = input.name?.trim();
    if (!name) throw new BadRequestException('กรุณากรอกชื่อวัตถุดิบ');

    const unitCost = input.unitCost ?? 0;
    if (typeof unitCost !== 'number' || !Number.isFinite(unitCost) || unitCost < 0) {
      throw new BadRequestException('ต้นทุนต่อหน่วยต้องไม่ติดลบ');
    }

    const stockQty = input.stockQty ?? 0;
    if (typeof stockQty !== 'number' || !Number.isFinite(stockQty) || stockQty < 0) {
      throw new BadRequestException('จำนวนสต็อกต้องไม่ติดลบ');
    }
    checkMinQty(input.minQty);

    const duplicate = await this.prisma.ingredient.findUnique({ where: { name } });
    if (duplicate) {
      throw new ConflictException(`มีวัตถุดิบชื่อ "${name}" อยู่แล้ว`);
    }

    try {
      await this.prisma.ingredient.create({
        data: {
          name,
          unit: input.unit || 'g',
          unitCost,
          stockQty,
          minQty: input.minQty ?? null,
          isActive: input.isActive ?? true,
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(`มีวัตถุดิบชื่อ "${name}" อยู่แล้ว`);
      }
      throw err;
    }

    return this.findAll();
  }

  async update(id: string, input: Partial<SaveIngredientInput>) {
    const current = await this.prisma.ingredient.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('ไม่พบวัตถุดิบ');

    const nextName = input.name !== undefined ? input.name.trim() : current.name;
    if (!nextName) throw new BadRequestException('กรุณากรอกชื่อวัตถุดิบ');

    if (input.unitCost !== undefined) {
      if (
        typeof input.unitCost !== 'number' ||
        !Number.isFinite(input.unitCost) ||
        input.unitCost < 0
      ) {
        throw new BadRequestException('ต้นทุนต่อหน่วยต้องไม่ติดลบ');
      }
    }

    if (input.stockQty !== undefined && input.stockQty !== null) {
      if (
        typeof input.stockQty !== 'number' ||
        !Number.isFinite(input.stockQty) ||
        input.stockQty < 0
      ) {
        throw new BadRequestException('จำนวนสต็อกต้องไม่ติดลบ');
      }
    }

    checkMinQty(input.minQty);

    if (nextName !== current.name) {
      const duplicate = await this.prisma.ingredient.findUnique({
        where: { name: nextName },
      });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException(`มีวัตถุดิบชื่อ "${nextName}" อยู่แล้ว`);
      }
    }

    try {
      await this.prisma.ingredient.update({
        where: { id },
        data: {
          name: nextName,
          unit: input.unit ?? current.unit,
          unitCost: input.unitCost ?? current.unitCost,
          stockQty:
            input.stockQty !== undefined && input.stockQty !== null
              ? input.stockQty
              : current.stockQty,
          minQty: input.minQty !== undefined ? input.minQty : current.minQty,
          isActive: input.isActive ?? current.isActive,
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(`มีวัตถุดิบชื่อ "${nextName}" อยู่แล้ว`);
      }
      throw err;
    }

    return this.findAll();
  }

  /** Goods received: add the quantity and re-average the cost per unit over all stock on hand. */
  async receive(id: string, input: { quantity?: number; totalCost?: number }) {
    return this.receiveMany([{ ...input, ingredientId: id }]);
  }

  /** One delivery: every line is saved, or none is. */
  async receiveMany(lines: ReceiveLine[]) {
    if (!Array.isArray(lines) || lines.length === 0 || lines.length > 500) {
      throw new BadRequestException('กรุณาระบุรายการรับของ 1-500 รายการ');
    }
    for (const line of lines) {
      const { ingredientId, quantity, totalCost } = line ?? {};
      if (typeof ingredientId !== 'string' || !ingredientId) {
        throw new BadRequestException('ไม่ได้ระบุวัตถุดิบ');
      }
      if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0) {
        throw new BadRequestException('จำนวนที่รับต้องมากกว่า 0');
      }
      if (typeof totalCost !== 'number' || !Number.isFinite(totalCost) || totalCost < 0) {
        throw new BadRequestException('ราคารวมต้องไม่ติดลบ');
      }
    }

    // Same lock as sale uploads, so a sale cannot overwrite the received stock.
    await this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('pos-stock'))`;
        // In order, so the same ingredient on two lines builds on itself.
        for (const line of lines) {
          const id = line.ingredientId as string;
          const quantity = line.quantity as number;
          const totalCost = line.totalCost as number;
          const current = await tx.ingredient.findUnique({ where: { id } });
          if (!current) throw new NotFoundException('ไม่พบวัตถุดิบ');

          const stockQty = current.stockQty + quantity;
          const unitCost = (current.stockQty * current.unitCost + totalCost) / stockQty;
          await tx.ingredient.update({
            where: { id },
            data: {
              stockQty: Math.round(stockQty * 1e6) / 1e6,
              unitCost: Math.round(unitCost * 1e6) / 1e6,
            },
          });
          await tx.stockReceipt.create({
            data: {
              ingredientId: id,
              name: current.name,
              unit: current.unit,
              quantity,
              totalCost,
            },
          });
        }
      },
      // A 500-line delivery takes longer than the 5 second default.
      { timeout: 30_000 },
    );

    return this.findAll();
  }

  // shortcut: newest 500 only; page on the server once a shop passes that.
  findReceipts() {
    return this.prisma.stockReceipt.findMany({
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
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
      const hasStock = raw.stockQty !== undefined && raw.stockQty !== null;
      const parsedStock = hasStock ? Number(raw.stockQty) : undefined;
      if (
        !name ||
        !Number.isFinite(unitCost) ||
        unitCost < 0 ||
        (hasStock && (!Number.isFinite(parsedStock) || (parsedStock ?? -1) < 0))
      ) {
        skipped++;
        continue;
      }

      const unit = raw.unit?.trim() || 'g';
      const existingId = existingByName.get(name);

      if (existingId) {
        // Only update stockQty when the imported file explicitly provides a stock value.
        await this.prisma.ingredient.update({
          where: { id: existingId },
          data: {
            unit,
            unitCost,
            ...(hasStock ? { stockQty: parsedStock as number } : {}),
            isActive: true,
          },
        });
        updated++;
      } else {
        const saved = await this.prisma.ingredient.create({
          data: {
            name,
            unit,
            unitCost,
            stockQty: hasStock ? (parsedStock as number) : 0,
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
