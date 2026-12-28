import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [branches, users] = await Promise.all([
      this.prisma.branch.findMany({
        orderBy: { createdAt: 'asc' },
        include: { _count: { select: { users: true } } },
      }),
      this.prisma.user.findMany({
        orderBy: { createdAt: 'asc' },
        include: { role: true, branch: true },
      }),
    ]);

    return {
      branches: branches.map((b) => ({
        id: b.id,
        code: b.code,
        name: b.name,
        staffCount: b._count.users,
        terminalInfo: b.terminalInfo,
        status: b.status === 'setup' ? 'setup' : 'active',
      })),
      users: users.map((u) => ({
        id: u.id,
        initials: u.initials,
        avatarBg: u.avatarBg,
        avatarColor: u.avatarColor,
        name: u.name,
        meta: u.meta,
        roleLabel: u.role.label,
        roleBg: u.role.badgeBg,
        roleColor: u.role.badgeColor,
      })),
    };
  }
}
