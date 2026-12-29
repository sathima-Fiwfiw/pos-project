import {
  BadRequestException,
  Body,
  Controller,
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

@Controller('pos-registers')
export class PosRegisterController {
  constructor(private readonly prisma: PrismaService) {}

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
