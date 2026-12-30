import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  NotFoundException,
  Post,
  Put,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from './prisma/prisma.service.js';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Only non-voided sales deduct stock. For equal-split bills (`share`),
 * all share records carry the full bill items, so only the first share deducts.
 */
function isDeductibleSale(sale: Record<string, unknown>): boolean {
  if (record(sale.voided)) return false;
  if (typeof sale.share === 'string' && sale.share.trim() !== '') {
    if (Number(sale.paidBefore) > 0) return false;
    if (sale.share.includes('คนที่ ') && !sale.share.includes('คนที่ 1/')) {
      return false;
    }
  }
  return true;
}

interface StockChangeItem {
  remoteId?: string;
  name: string;
  qty: number;
  sign: -1 | 1;
}

function collectSaleItems(
  sale: Record<string, unknown>,
  sign: -1 | 1,
  out: StockChangeItem[],
) {
  if (!Array.isArray(sale.items)) return;
  for (const rawItem of sale.items as unknown[]) {
    if (!record(rawItem)) continue;
    const qty = Number(rawItem.qty);
    const name = typeof rawItem.name === 'string' ? rawItem.name.trim() : '';
    const remoteId =
      typeof rawItem.remoteId === 'string' && rawItem.remoteId.trim()
        ? rawItem.remoteId.trim()
        : undefined;
    if ((!remoteId && !name) || !Number.isFinite(qty) || qty <= 0) continue;
    out.push({ remoteId, name, qty, sign });
  }
}

interface RegisterSaleItem {
  name: string;
  price: number;
  qty: number;
  detail?: string;
  note?: string;
}

interface RegisterSale {
  id: string;
  registerId: string;
  time: number;
  table: string;
  items: RegisterSaleItem[];
  total: number;
  discount: number;
  method: string;
  share?: string;
  voided?: {
    time: number;
    reason: string;
    by: string;
  };
}

@Controller('pos-registers')
export class PosRegisterController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('sales')
  async getSalesOverview() {
    const registers = await this.prisma.posRegister.findMany({
      orderBy: { updatedAt: 'desc' },
    });

    const saleMap = new Map<string, RegisterSale>();
    let openBillsCount = 0;

    for (const reg of registers) {
      if (record(reg.book) && record(reg.book.bills)) {
        for (const bill of Object.values(reg.book.bills)) {
          if (record(bill) && Array.isArray(bill.items) && bill.items.length > 0) {
            openBillsCount++;
          }
        }
      }

      if (!Array.isArray(reg.sales)) continue;
      for (const raw of reg.sales) {
        if (!record(raw) || typeof raw.id !== 'string') continue;
        const items: RegisterSaleItem[] = Array.isArray(raw.items)
          ? (raw.items as unknown[])
              .filter(record)
              .map((it) => ({
                name: typeof it.name === 'string' ? it.name : '',
                price: Number(it.price) || 0,
                qty: Number(it.qty) || 0,
                detail: typeof it.detail === 'string' ? it.detail : undefined,
                note: typeof it.note === 'string' ? it.note : undefined,
              }))
          : [];

        const voided =
          record(raw.voided) && typeof raw.voided.reason === 'string'
            ? {
                time: Number(raw.voided.time) || 0,
                reason: raw.voided.reason,
                by: typeof raw.voided.by === 'string' ? raw.voided.by : '',
              }
            : undefined;

        const key = `${reg.id}:${raw.id}`;
        saleMap.set(key, {
          id: raw.id,
          registerId: reg.id,
          time: Number(raw.time) || reg.updatedAt.getTime(),
          table: typeof raw.table === 'string' ? raw.table : '',
          items,
          total: Number(raw.total) || 0,
          discount: Number(raw.discount) || 0,
          method: typeof raw.method === 'string' ? raw.method : 'เงินสด',
          share: typeof raw.share === 'string' ? raw.share : undefined,
          voided,
        });
      }
    }

    const sales = Array.from(saleMap.values()).sort((a, b) => b.time - a.time);

    let totalRevenue = 0;
    let billCount = 0;
    let voidCount = 0;
    let voidTotal = 0;
    const byMethod: Record<string, { count: number; total: number }> = {};

    for (const sale of sales) {
      if (sale.voided) {
        voidCount++;
        voidTotal += sale.total;
      } else {
        billCount++;
        totalRevenue += sale.total;
        const entry = byMethod[sale.method] ?? { count: 0, total: 0 };
        entry.count++;
        entry.total += sale.total;
        byMethod[sale.method] = entry;
      }
    }

    return {
      summary: {
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        billCount,
        voidCount,
        voidTotal: Math.round(voidTotal * 100) / 100,
        averageBill:
          billCount > 0 ? Math.round((totalRevenue / billCount) * 100) / 100 : 0,
        openBillsCount,
        byMethod,
      },
      sales,
    };
  }

  @Post()
  create() {
    return this.prisma.posRegister.create({ data: {}, select: { id: true } });
  }

  @Put()
  @HttpCode(204)
  async save(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: unknown,
  ) {
    const id = /^Bearer ([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i.exec(
      authorization ?? '',
    )?.[1];
    if (!id) throw new NotFoundException('POS register not found');
    if (
      !record(body) ||
      !record(body.book) ||
      typeof body.book.table !== 'string' ||
      !record(body.book.bills) ||
      !Array.isArray(body.sales) ||
      !body.sales.every((sale: unknown) => record(sale) && typeof sale.id === 'string')
    ) {
      throw new BadRequestException('Invalid POS register snapshot');
    }
    const { book, sales } = body as { book: object; sales: unknown[] };

    // Stock is read, computed, then written, so uploads must take turns or one sale overwrites another.
    // shortcut: one lock for the whole shop; lock per branch if uploads ever queue long enough to time out.
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('pos-stock'))`;

      const existing = await tx.posRegister.findUnique({
        where: { id },
      });
      if (!existing) throw new NotFoundException('POS register not found');

      const prevActiveById = new Map<string, Record<string, unknown>>();
      if (Array.isArray(existing.sales)) {
        for (const raw of existing.sales as unknown[]) {
          if (record(raw) && typeof raw.id === 'string' && isDeductibleSale(raw)) {
            prevActiveById.set(raw.id, raw);
          }
        }
      }

      const nextActiveById = new Map<string, Record<string, unknown>>();
      for (const raw of sales) {
        if (record(raw) && typeof raw.id === 'string' && isDeductibleSale(raw)) {
          nextActiveById.set(raw.id, raw);
        }
      }

      const stockChanges: StockChangeItem[] = [];
      for (const [saleId, sale] of nextActiveById) {
        if (!prevActiveById.has(saleId)) {
          collectSaleItems(sale, -1, stockChanges);
        }
      }
      for (const [saleId, sale] of prevActiveById) {
        if (!nextActiveById.has(saleId)) {
          collectSaleItems(sale, 1, stockChanges);
        }
      }

      const deltaByIngredient = new Map<string, number>();
      const currentStockByIngredient = new Map<string, number>();

      if (stockChanges.length > 0) {
        const products = await tx.product.findMany({
          include: {
            recipeItems: {
              include: { ingredient: true },
            },
          },
        });
        const productById = new Map(products.map((p) => [p.id, p]));
        const productByName = new Map(
          products.map((p) => [p.name.trim().toLowerCase(), p]),
        );

        for (const change of stockChanges) {
          const product =
            (change.remoteId ? productById.get(change.remoteId) : undefined) ??
            (change.name ? productByName.get(change.name.toLowerCase()) : undefined);
          if (!product || !Array.isArray(product.recipeItems)) continue;

          for (const ri of product.recipeItems) {
            if (!ri.ingredient || ri.quantity <= 0) continue;
            const prevDelta = deltaByIngredient.get(ri.ingredientId) ?? 0;
            deltaByIngredient.set(
              ri.ingredientId,
              prevDelta + change.sign * ri.quantity * change.qty,
            );
            if (!currentStockByIngredient.has(ri.ingredientId)) {
              currentStockByIngredient.set(ri.ingredientId, ri.ingredient.stockQty);
            }
          }
        }
      }

      const stockOps = Array.from(deltaByIngredient.entries())
        .filter(([, delta]) => Math.abs(delta) > 1e-9)
        .map(([ingredientId, delta]) => {
          const currentStock = currentStockByIngredient.get(ingredientId) ?? 0;
          const nextStock = Math.max(
            0,
            Math.round((currentStock + delta) * 10000) / 10000,
          );
          return tx.ingredient.update({
            where: { id: ingredientId },
            data: { stockQty: nextStock },
          });
        });

      await tx.posRegister.update({
        where: { id },
        data: {
          book: book as Prisma.InputJsonObject,
          sales: sales as Prisma.InputJsonArray,
        },
      });
      await Promise.all(stockOps);
    });
  }
}
