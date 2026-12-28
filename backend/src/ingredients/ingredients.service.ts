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
}
