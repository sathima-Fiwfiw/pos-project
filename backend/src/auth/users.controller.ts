import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service.js';
import { CurrentUser, type AuthUser } from './auth.decorators.js';
import { ROLES } from './auth.service.js';
import { hashPassword } from './password.js';

const select = {
  id: true,
  name: true,
  username: true,
  isActive: true,
  branchId: true,
  role: { select: { code: true } },
  branch: { select: { name: true } },
} as const;

function password(value: unknown): string {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    throw new BadRequestException('รหัสผ่านต้องยาว 8-128 ตัวอักษร');
  }
  return value;
}

// Admin only: no @AllowBranch here.
@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.user.findMany({
      where: { username: { not: null } },
      orderBy: { createdAt: 'asc' },
      select,
    });
  }

  @Post()
  async create(
    @Body() body: { name?: unknown; username?: unknown; password?: unknown; role?: unknown; branchId?: unknown },
  ) {
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    if (!name || name.length > 60) throw new BadRequestException('กรุณากรอกชื่อ (ไม่เกิน 60 ตัวอักษร)');
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      throw new BadRequestException('ชื่อผู้ใช้ต้องเป็น a-z, 0-9, จุด ขีด หรือขีดล่าง 3-32 ตัว');
    }
    if (body.role !== 'ADMIN' && body.role !== 'BRANCH' && body.role !== 'KITCHEN') throw new BadRequestException('กรุณาเลือกสิทธิ์');
    const plain = password(body.password);

    let branchId: string | null = null;
    if (body.role !== 'ADMIN') {
      const branch =
        typeof body.branchId === 'string'
          ? await this.prisma.branch.findUnique({ where: { id: body.branchId } })
          : null;
      if (!branch) throw new BadRequestException('บัญชีสาขาและครัวต้องเลือกสาขา');
      branchId = branch.id;
    }
    if (await this.prisma.user.findFirst({ where: { OR: [{ username }, { name }] } })) {
      throw new BadRequestException('ชื่อหรือชื่อผู้ใช้นี้มีอยู่แล้ว');
    }

    const role = ROLES[body.role];
    const { id } = await this.prisma.role.upsert({ where: { code: role.code }, update: {}, create: role });
    return this.prisma.user.create({
      data: {
        name,
        username,
        passwordHash: await hashPassword(plain),
        initials: name.slice(0, 2),
        meta: '',
        avatarBg: role.badgeBg,
        avatarColor: role.badgeColor,
        roleId: id,
        branchId,
      },
      select,
    });
  }

  // Turning an account off or changing its password signs it out everywhere.
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: { isActive?: unknown; password?: unknown },
    @CurrentUser() current: AuthUser,
  ) {
    const data: { isActive?: boolean; passwordHash?: string } = {};
    if (typeof body?.isActive === 'boolean') data.isActive = body.isActive;
    if (body?.password !== undefined) data.passwordHash = await hashPassword(password(body.password));
    if (!Object.keys(data).length) throw new BadRequestException('ไม่มีข้อมูลให้แก้');
    if (data.isActive === false && id === current.id) {
      throw new BadRequestException('ปิดบัญชีที่กำลังใช้อยู่ไม่ได้');
    }
    if (!(await this.prisma.user.findUnique({ where: { id } }))) throw new NotFoundException('ไม่พบบัญชี');
    const user = await this.prisma.user.update({ where: { id }, data, select });
    await this.prisma.session.deleteMany({ where: { userId: id } });
    return user;
  }
}
