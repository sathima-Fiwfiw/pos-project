import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { HIDDEN_BRANCH_CODES } from '../account/account.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 'P2002'
  );
}

export interface CreateStoreInput {
  name: string;
  code?: string;
  terminalInfo?: string;
  status?: 'active' | 'setup';
  phone?: string;
  address?: string;
  taxId?: string;
  vatRate?: number;
  serviceChargeRate?: number;
  promptPayId?: string;
  receiptHeader?: string;
  receiptFooter?: string;
  initialTableCount?: number;
}

export interface UpdateStoreInput {
  name?: string;
  code?: string;
  terminalInfo?: string;
  status?: 'active' | 'setup';
  phone?: string;
  address?: string;
  taxId?: string;
  vatRate?: number;
  serviceChargeRate?: number;
  promptPayId?: string;
  receiptHeader?: string;
  receiptFooter?: string;
  isOpen?: boolean;
}

export interface SaveTableInput {
  name: string;
  zone?: string;
  seats?: number;
  isActive?: boolean;
}

export interface BulkCreateTablesInput {
  count: number;
  prefix?: string;
  zone?: string;
  seats?: number;
}

@Injectable()
export class StoresService {
  constructor(private readonly prisma: PrismaService) {}

  private validateRate(value: unknown, label: string): number {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0 || num > 100) {
      throw new BadRequestException(`${label}ต้องอยู่ระหว่าง 0 ถึง 100`);
    }
    return Math.round(num * 100) / 100;
  }

  async findAll() {
    const rows = await this.prisma.branch.findMany({
      where: { code: { notIn: HIDDEN_BRANCH_CODES } },
      orderBy: [{ createdAt: 'asc' }],
      include: {
        tables: {
          orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        },
        _count: { select: { users: true, tables: true } },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      terminalInfo: row.terminalInfo,
      status: row.status === 'setup' ? 'setup' : 'active',
      isOpen: row.isOpen,
      phone: row.phone,
      address: row.address,
      taxId: row.taxId,
      vatRate: row.vatRate,
      serviceChargeRate: row.serviceChargeRate,
      promptPayId: row.promptPayId,
      receiptHeader: row.receiptHeader,
      receiptFooter: row.receiptFooter,
      staffCount: row._count?.users ?? 0,
      tableCount: row._count?.tables ?? (row.tables?.length ?? 0),
      tables: (row.tables ?? []).map((t) => ({
        id: t.id,
        name: t.name,
        zone: t.zone,
        seats: t.seats,
        displayOrder: t.displayOrder,
        isActive: t.isActive,
        branchId: t.branchId,
      })),
    }));
  }

  async createStore(input: CreateStoreInput) {
    const name = input.name?.trim();
    if (!name) throw new BadRequestException('กรุณากรอกชื่อร้าน / สาขา');

    const existingAll = await this.prisma.branch.findMany({
      select: { code: true },
    });
    const usedCodes = new Set(existingAll.map((b) => b.code.toUpperCase()));

    let code = input.code?.trim().toUpperCase();
    if (!code) {
      let seq = existingAll.length + 1;
      while (usedCodes.has(`BR-${String(seq).padStart(2, '0')}`)) seq++;
      code = `BR-${String(seq).padStart(2, '0')}`;
    } else if (usedCodes.has(code)) {
      throw new ConflictException(`มีรหัสร้าน "${code}" อยู่แล้ว`);
    }

    const vatRate =
      input.vatRate !== undefined ? this.validateRate(input.vatRate, 'ภาษี VAT (%)') : 7;
    const serviceChargeRate =
      input.serviceChargeRate !== undefined
        ? this.validateRate(input.serviceChargeRate, 'ค่าบริการ (%)')
        : 0;

    const initialTables = Math.max(
      0,
      Math.min(100, Math.floor(Number(input.initialTableCount ?? 0) || 0)),
    );

    let created;
    try {
      created = await this.prisma.branch.create({
        data: {
          name,
          code,
          terminalInfo: input.terminalInfo?.trim() || '1 เครื่อง POS',
          status: input.status === 'setup' ? 'setup' : 'active',
          phone: input.phone?.trim() ?? '',
          address: input.address?.trim() ?? '',
          taxId: input.taxId?.trim() ?? '',
          vatRate,
          serviceChargeRate,
          promptPayId: input.promptPayId?.trim() ?? '',
          receiptHeader: input.receiptHeader?.trim() || name,
          receiptFooter: input.receiptFooter?.trim() || 'ขอบคุณที่ใช้บริการ',
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(`มีรหัสร้าน "${code}" อยู่แล้ว`);
      }
      throw err;
    }

    if (initialTables > 0) {
      await this.prisma.diningTable.createMany({
        data: Array.from({ length: initialTables }, (_, idx) => ({
          branchId: created.id,
          name: String(idx + 1),
          zone: 'โซนหลัก',
          seats: 4,
          displayOrder: idx + 1,
          isActive: true,
        })),
      });
    }

    return this.findAll();
  }

  async updateStore(id: string, input: UpdateStoreInput) {
    const current = await this.prisma.branch.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('ไม่พบร้าน / สาขา');

    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new BadRequestException('กรุณากรอกชื่อร้าน / สาขา');

    const code =
      input.code !== undefined ? input.code.trim().toUpperCase() : current.code;
    if (!code) throw new BadRequestException('กรุณากรอกรหัสร้าน');

    if (code !== current.code) {
      const duplicate = await this.prisma.branch.findUnique({ where: { code } });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException(`มีรหัสร้าน "${code}" อยู่แล้ว`);
      }
    }

    const vatRate =
      input.vatRate !== undefined
        ? this.validateRate(input.vatRate, 'ภาษี VAT (%)')
        : current.vatRate;
    const serviceChargeRate =
      input.serviceChargeRate !== undefined
        ? this.validateRate(input.serviceChargeRate, 'ค่าบริการ (%)')
        : current.serviceChargeRate;

    if (input.isOpen !== undefined && typeof input.isOpen !== 'boolean') {
      throw new BadRequestException('สถานะเปิด/ปิดร้านไม่ถูกต้อง');
    }

    try {
      await this.prisma.branch.update({
        where: { id },
        data: {
          name,
          code,
          terminalInfo:
            input.terminalInfo !== undefined
              ? input.terminalInfo.trim()
              : current.terminalInfo,
          status:
            input.status !== undefined
              ? input.status === 'setup'
                ? 'setup'
                : 'active'
              : current.status,
          isOpen: input.isOpen ?? current.isOpen,
          phone: input.phone !== undefined ? input.phone.trim() : current.phone,
          address:
            input.address !== undefined ? input.address.trim() : current.address,
          taxId: input.taxId !== undefined ? input.taxId.trim() : current.taxId,
          vatRate,
          serviceChargeRate,
          promptPayId:
            input.promptPayId !== undefined
              ? input.promptPayId.trim()
              : current.promptPayId,
          receiptHeader:
            input.receiptHeader !== undefined
              ? input.receiptHeader.trim()
              : current.receiptHeader,
          receiptFooter:
            input.receiptFooter !== undefined
              ? input.receiptFooter.trim()
              : current.receiptFooter,
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(`มีรหัสร้าน "${code}" อยู่แล้ว`);
      }
      throw err;
    }

    return this.findAll();
  }

  async removeStore(id: string) {
    const current = await this.prisma.branch.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('ไม่พบร้าน / สาขา');

    const all = await this.prisma.branch.findMany({
      where: { code: { notIn: HIDDEN_BRANCH_CODES } },
      select: { id: true },
    });
    if (all.length <= 1) {
      throw new ConflictException('ต้องมีร้านอย่างน้อย 1 ร้านในระบบ ไม่สามารถลบได้');
    }

    await this.prisma.branch.delete({ where: { id } });
    return this.findAll();
  }

  async findTables(storeId: string) {
    const store = await this.prisma.branch.findUnique({ where: { id: storeId } });
    if (!store) throw new NotFoundException('ไม่พบร้าน / สาขา');

    return this.prisma.diningTable.findMany({
      where: { branchId: storeId },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createTable(storeId: string, input: SaveTableInput) {
    const store = await this.prisma.branch.findUnique({ where: { id: storeId } });
    if (!store) throw new NotFoundException('ไม่พบร้าน / สาขา');

    const name = input.name?.trim();
    if (!name) throw new BadRequestException('กรุณากรอกชื่อหรือหมายเลขโต๊ะ');

    const seats = Math.floor(Number(input.seats ?? 4));
    if (!Number.isFinite(seats) || seats < 1 || seats > 100) {
      throw new BadRequestException('จำนวนที่นั่งต้องอยู่ระหว่าง 1 ถึง 100');
    }

    const existing = await this.prisma.diningTable.findMany({
      where: { branchId: storeId },
      orderBy: { displayOrder: 'asc' },
    });

    if (existing.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
      throw new ConflictException(`มีโต๊ะ "${name}" ในร้านนี้อยู่แล้ว`);
    }

    const maxOrder = existing.reduce((max, t) => Math.max(max, t.displayOrder), 0);

    try {
      await this.prisma.diningTable.create({
        data: {
          branchId: storeId,
          name,
          zone: input.zone?.trim() || 'โซนหลัก',
          seats,
          displayOrder: maxOrder + 1,
          isActive: input.isActive ?? true,
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(`มีโต๊ะ "${name}" ในร้านนี้อยู่แล้ว`);
      }
      throw err;
    }

    return this.findAll();
  }

  async createTablesBulk(storeId: string, input: BulkCreateTablesInput) {
    const store = await this.prisma.branch.findUnique({ where: { id: storeId } });
    if (!store) throw new NotFoundException('ไม่พบร้าน / สาขา');

    const count = Math.floor(Number(input.count));
    if (!Number.isFinite(count) || count < 1 || count > 50) {
      throw new BadRequestException('จำนวนโต๊ะที่เพิ่มต่อครั้งต้องอยู่ระหว่าง 1 ถึง 50');
    }

    const seats = Math.floor(Number(input.seats ?? 4));
    if (!Number.isFinite(seats) || seats < 1 || seats > 100) {
      throw new BadRequestException('จำนวนที่นั่งต้องอยู่ระหว่าง 1 ถึง 100');
    }

    const prefix = input.prefix?.trim() ?? '';
    const zone = input.zone?.trim() || 'โซนหลัก';

    const existing = await this.prisma.diningTable.findMany({
      where: { branchId: storeId },
      select: { name: true, displayOrder: true },
    });
    const usedNames = new Set(existing.map((t) => t.name.toLowerCase()));
    let nextOrder =
      existing.reduce((max, t) => Math.max(max, t.displayOrder), 0) + 1;

    const toCreate: {
      branchId: string;
      name: string;
      zone: string;
      seats: number;
      displayOrder: number;
      isActive: boolean;
    }[] = [];

    let num = 1;
    while (toCreate.length < count) {
      const candidate = prefix ? `${prefix}${num}` : String(num);
      num++;
      if (usedNames.has(candidate.toLowerCase())) continue;
      usedNames.add(candidate.toLowerCase());
      toCreate.push({
        branchId: storeId,
        name: candidate,
        zone,
        seats,
        displayOrder: nextOrder++,
        isActive: true,
      });
    }

    await this.prisma.diningTable.createMany({ data: toCreate });
    return this.findAll();
  }

  async updateTable(
    storeId: string,
    tableId: string,
    input: Partial<SaveTableInput>,
  ) {
    const current = await this.prisma.diningTable.findUnique({
      where: { id: tableId },
    });
    if (!current || current.branchId !== storeId) {
      throw new NotFoundException('ไม่พบโต๊ะที่ต้องการแก้ไข');
    }

    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new BadRequestException('กรุณากรอกชื่อหรือหมายเลขโต๊ะ');

    let seats = current.seats;
    if (input.seats !== undefined) {
      seats = Math.floor(Number(input.seats));
      if (!Number.isFinite(seats) || seats < 1 || seats > 100) {
        throw new BadRequestException('จำนวนที่นั่งต้องอยู่ระหว่าง 1 ถึง 100');
      }
    }

    if (name.toLowerCase() !== current.name.toLowerCase()) {
      const siblings = await this.prisma.diningTable.findMany({
        where: { branchId: storeId },
        select: { id: true, name: true },
      });
      if (
        siblings.some(
          (t) => t.id !== tableId && t.name.toLowerCase() === name.toLowerCase(),
        )
      ) {
        throw new ConflictException(`มีโต๊ะ "${name}" ในร้านนี้อยู่แล้ว`);
      }
    }

    try {
      await this.prisma.diningTable.update({
        where: { id: tableId },
        data: {
          name,
          zone: input.zone !== undefined ? input.zone.trim() || 'โซนหลัก' : current.zone,
          seats,
          isActive: input.isActive ?? current.isActive,
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(`มีโต๊ะ "${name}" ในร้านนี้อยู่แล้ว`);
      }
      throw err;
    }

    return this.findAll();
  }

  async removeTable(storeId: string, tableId: string) {
    const current = await this.prisma.diningTable.findUnique({
      where: { id: tableId },
    });
    if (!current || current.branchId !== storeId) {
      throw new NotFoundException('ไม่พบโต๊ะที่ต้องการลบ');
    }
    const store = await this.prisma.branch.findUnique({ where: { id: storeId } });
    // A store still being set up has no POS to close it.
    if (store?.status === 'active' && store.isOpen) {
      throw new ConflictException('ร้านเปิดอยู่ ไม่สามารถลบโต๊ะได้ กรุณาปิดร้านบน POS ก่อน');
    }

    await this.prisma.diningTable.delete({ where: { id: tableId } });
    return this.findAll();
  }
}
