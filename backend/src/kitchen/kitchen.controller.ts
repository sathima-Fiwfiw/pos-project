import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Allow, CurrentUser, type AuthUser } from '../auth/auth.decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');

/** Orders waiting to be cooked. The till sends them, the kitchen marks them done, the till serves them. */
@ApiTags('kitchen')
@Controller('kitchen-tickets')
export class KitchenController {
  constructor(private readonly prisma: PrismaService) {}

  // Sending the same ticket again changes nothing, so a till can retry after losing signal.
  @Allow('BRANCH')
  @Post()
  @HttpCode(204)
  async create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    if (
      !record(body) ||
      !/^[\w-]{8,64}$/.test(text(body.id, 65)) ||
      typeof body.table !== 'string' ||
      !Array.isArray(body.items) ||
      body.items.length === 0 ||
      body.items.length > 200
    ) {
      throw new BadRequestException('Invalid kitchen ticket');
    }
    const lines = body.items.map((item: unknown) => {
      if (!record(item) || !text(item.name, 200) || !(Number(item.qty) > 0)) {
        throw new BadRequestException('Invalid kitchen ticket item');
      }
      return {
        remoteId: text(item.remoteId, 64),
        name: text(item.name, 200),
        qty: Number(item.qty),
        detail: text(item.detail, 300),
        note: text(item.note, 300),
      };
    });

    const products = await this.prisma.product.findMany({
      where: { id: { in: lines.map((line) => line.remoteId).filter(Boolean) } },
      select: { id: true, category: { select: { toKitchen: true } } },
    });
    // A menu the server does not know is cooked rather than lost.
    const skipped = new Set(
      products.filter((p) => p.category?.toKitchen === false).map((p) => p.id),
    );
    const items = lines
      .filter((line) => !skipped.has(line.remoteId))
      .map(({ remoteId: _remoteId, ...line }) => line);
    if (!items.length) return;

    const id = body.id as string;
    await this.prisma.kitchenTicket.upsert({
      where: { id },
      update: {},
      create: { id, branchId: user.branchId, table: text(body.table, 100), items },
    });
  }

  // Everything not served yet from the last day, oldest first.
  @Allow('BRANCH', 'KITCHEN')
  @Get()
  findOpen(@CurrentUser() user: AuthUser) {
    return this.prisma.kitchenTicket.findMany({
      where: {
        servedAt: null,
        createdAt: { gt: new Date(Date.now() - DAY_MS) },
        // An admin's till has no branch, so its tickets show in every kitchen.
        ...(user.branchId ? { OR: [{ branchId: user.branchId }, { branchId: null }] } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  // The kitchen says what is done (or takes it back); the till says what has been served.
  @Allow('BRANCH', 'KITCHEN')
  @Patch(':id')
  @HttpCode(204)
  async update(
    @Param('id') id: string,
    @Body() body: { done?: unknown; served?: unknown },
    @CurrentUser() user: AuthUser,
  ) {
    const done = typeof body?.done === 'boolean' ? body.done : undefined;
    const served = body?.served === true;
    if ((done === undefined) === !served) throw new BadRequestException('ไม่มีข้อมูลให้แก้');
    if (done !== undefined && user.role === 'BRANCH') {
      throw new ForbiddenException('เฉพาะครัวเท่านั้นที่กดเสร็จได้');
    }
    if (served && user.role === 'KITCHEN') {
      throw new ForbiddenException('เฉพาะหน้าร้านเท่านั้นที่กดเสิร์ฟได้');
    }
    const ticket = await this.prisma.kitchenTicket.findUnique({ where: { id } });
    if (!ticket || (user.branchId && ticket.branchId && ticket.branchId !== user.branchId)) {
      throw new NotFoundException('ไม่พบใบสั่ง');
    }
    await this.prisma.kitchenTicket.update({
      where: { id },
      data: served ? { servedAt: new Date() } : { doneAt: done ? new Date() : null },
    });
  }
}
