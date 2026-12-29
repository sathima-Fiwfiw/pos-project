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
    const saved = await this.prisma.posRegister.updateMany({
      where: { id },
      data: {
        book: body.book as Prisma.InputJsonObject,
        sales: body.sales as Prisma.InputJsonArray,
      },
    });
    if (!saved.count) throw new NotFoundException('POS register not found');
  }
}
