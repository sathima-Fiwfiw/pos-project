import { AllowBranch } from './auth/auth.decorators.js';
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
import { saleLines, unitCostOf, type SaleLine } from './sale-cost.js';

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

type Sale = Record<string, unknown>;
type Amounts = Map<string, number>;

interface RecipeProduct {
  id: string;
  name: string;
  recipeItems?: {
    ingredientId: string;
    quantity: number;
    ingredient: { stockQty: number; unitCost: number } | null;
  }[];
}

function productOf(item: unknown, products: RecipeProduct[]) {
  if (!record(item)) return undefined;
  const name = typeof item.name === 'string' ? item.name.trim().toLowerCase() : '';
  return (
    products.find((p) => p.id === item.remoteId) ??
    products.find((p) => p.name.trim().toLowerCase() === name)
  );
}

const round = (value: number) => Math.round(value * 10000) / 10000;

/**
 * What each upload should have deducted, one entry per bill. Sales sharing a
 * billId are one bill: its food leaves stock once while any of them stands, and
 * the latest one has the items. Older sales without billId keep the share rule.
 */
// shortcut: joining two part-paid tables deducts one of them twice; the POS
// would have to send every bill id it merged.
function bills(sales: unknown): Map<string, Sale> {
  const found = new Map<string, Sale>();
  if (!Array.isArray(sales)) return found;
  for (const raw of sales as unknown[]) {
    if (!record(raw) || typeof raw.id !== 'string') continue;
    if (typeof raw.billId !== 'string') {
      if (isDeductibleSale(raw)) found.set(`sale:${raw.id}`, raw);
      continue;
    }
    if (record(raw.voided)) continue;
    const key = `bill:${raw.billId}`;
    const other = found.get(key);
    if (!other || Number(raw.time) > Number(other.time)) found.set(key, raw);
  }
  return found;
}

function ingredientsOf(sale: Sale, products: RecipeProduct[]): Amounts {
  const amounts: Amounts = new Map();
  if (!Array.isArray(sale.items)) return amounts;
  for (const item of sale.items as unknown[]) {
    if (!record(item)) continue;
    const qty = Number(item.qty);
    if (!Number.isFinite(qty) || qty <= 0) continue;
    for (const ri of productOf(item, products)?.recipeItems ?? []) {
      if (!ri.ingredient || ri.quantity <= 0) continue;
      amounts.set(
        ri.ingredientId,
        (amounts.get(ri.ingredientId) ?? 0) + ri.quantity * qty,
      );
    }
  }
  return amounts;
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
  // False when another sale of the same bill already stands for its food.
  countsItems: boolean;
  voided?: {
    time: number;
    reason: string;
    by: string;
  };
  lines: SaleLine[];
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
      const counted = new Set<unknown>(bills(reg.sales).values());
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
          countsItems: counted.has(raw),
          lines: saleLines(
            items,
            Number(raw.total) || 0,
            Number(raw.discount) || 0,
            // itemCosts lines up with the uploaded items, which were all records.
            raw.itemCosts,
          ),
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

  @AllowBranch()
  @Post()
  create() {
    return this.prisma.posRegister.create({ data: {}, select: { id: true } });
  }

  @AllowBranch()
  @Put()
  @HttpCode(204)
  async save(
    // Authorization carries the signed-in session, so the register names itself here.
    @Headers('x-register-id') registerId: string | undefined,
    @Body() body: unknown,
  ) {
    const id = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.exec(registerId ?? '')?.[0];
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

      const before = bills(existing.sales);
      const after = bills(sales);
      // Only the server says what a sale took out of stock and what it cost.
      const stored = new Map<unknown, Sale>();
      const known = new Map(
        (Array.isArray(existing.sales) ? (existing.sales as unknown[]) : [])
          .filter(record)
          .map((sale) => [sale.id, sale]),
      );
      const fresh: Sale[] = [];
      for (const raw of sales as Sale[]) {
        const { deducted: _ignored, itemCosts: _untrusted, ...sale } = raw;
        stored.set(raw, sale);
        const old = known.get(raw.id);
        // A sale already received keeps its cost, or stays without one.
        if (!old) fresh.push(raw);
        else if (old.itemCosts !== undefined) sale.itemCosts = old.itemCosts;
      }

      const changed: string[] = [];
      for (const key of new Set([...before.keys(), ...after.keys()])) {
        const was = before.get(key);
        const now = after.get(key);
        if (was && now && JSON.stringify(was.items) === JSON.stringify(now.items)) {
          if (was.deducted !== undefined) stored.get(now)!.deducted = was.deducted;
        } else {
          changed.push(key);
        }
      }

      const stock = new Map<string, number>();
      const touched = new Set<string>();
      if (changed.length > 0 || fresh.length > 0) {
        const products: RecipeProduct[] = await tx.product.findMany({
          include: {
            recipeItems: {
              include: { ingredient: true },
            },
          },
        });
        for (const raw of fresh) {
          if (!Array.isArray(raw.items)) continue;
          stored.get(raw)!.itemCosts = (raw.items as unknown[])
            .filter(record)
            .map((item) => unitCostOf(productOf(item, products)));
        }
        for (const product of products) {
          for (const ri of product.recipeItems ?? []) {
            if (ri.ingredient) stock.set(ri.ingredientId, ri.ingredient.stockQty);
          }
        }

        const plans = changed.map((key) => {
          const was = before.get(key);
          const now = after.get(key);
          const wanted = was ? ingredientsOf(was, products) : new Map<string, number>();
          // Sales uploaded before amounts were recorded count as fully deducted.
          const held: Amounts =
            was && record(was.deducted)
              ? new Map(Object.entries(was.deducted as Record<string, number>))
              : new Map(wanted);
          return { now, wanted, next: now && ingredientsOf(now, products), held };
        });

        // An ingredient can be on an old sale after leaving every recipe.
        const unknown = plans
          .flatMap((plan) => [...plan.held.keys()])
          .filter((id) => !stock.has(id));
        if (unknown.length > 0) {
          const rows = await tx.ingredient.findMany({
            where: { id: { in: unknown } },
          });
          for (const row of rows) stock.set(row.id, row.stockQty);
        }

        const give = (id: string, amount: number) => {
          const onHand = stock.get(id);
          if (onHand === undefined || amount === 0) return;
          stock.set(id, round(onHand + amount));
          touched.add(id);
        };

        // Returns first, so a voided bill's food is there for the next one.
        for (const { now, wanted, next, held } of plans) {
          for (const [id, amount] of held) {
            const less = next ? (wanted.get(id) ?? 0) - (next.get(id) ?? 0) : amount;
            const back = Math.min(amount, Math.max(0, less));
            give(id, back);
            held.set(id, round(amount - back));
          }
          if (!now) held.clear();
        }
        // Stock stops at zero; record only what was really there to take.
        for (const { now, wanted, next, held } of plans) {
          if (!now || !next) continue;
          for (const [id, amount] of next) {
            const more = amount - (wanted.get(id) ?? 0);
            const take = Math.min(stock.get(id) ?? 0, Math.max(0, more));
            give(id, -take);
            held.set(id, round((held.get(id) ?? 0) + take));
          }
          stored.get(now)!.deducted = Object.fromEntries(held);
        }
      }

      const stockOps = [...touched].map((id) =>
        tx.ingredient.update({
          where: { id },
          data: { stockQty: stock.get(id) },
        }),
      );

      await tx.posRegister.update({
        where: { id },
        data: {
          book: book as Prisma.InputJsonObject,
          sales: (sales as Sale[]).map((raw) => stored.get(raw)) as Prisma.InputJsonArray,
        },
      });
      await Promise.all(stockOps);
    });
  }
}
