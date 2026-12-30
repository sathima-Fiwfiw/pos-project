import { HttpException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from './auth.decorators.js';
import { hashPassword, verifyPassword } from './password.js';

export const ROLES = {
  ADMIN: { code: 'ADMIN', name: 'Admin', label: 'Admin — ผู้ดูแลระบบ', badgeBg: '#FFF4ED', badgeColor: '#C2410C' },
  BRANCH: { code: 'BRANCH', name: 'สาขา POS', label: 'สาขา POS — หน้าร้าน', badgeBg: '#F0F9FF', badgeColor: '#0369A1' },
  KITCHEN: { code: 'KITCHEN', name: 'ครัว', label: 'ครัว — จอครัว', badgeBg: '#ECFDF5', badgeColor: '#047857' },
} as const;

const WEB_SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;

const digest = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  // shortcut: counted in memory, so a restart clears it; move to the database if the API runs as more than one process.
  private readonly failures = new Map<string, { count: number; until: number }>();

  constructor(private readonly prisma: PrismaService) {}

  async login(username: string, password: string, client: 'web' | 'pos', ip: string) {
    const name = username.trim().toLowerCase();
    const key = `${ip}|${name}`;
    const now = Date.now();
    const failed = this.failures.get(key);
    if (failed && failed.until > now && failed.count >= MAX_FAILURES) {
      throw new HttpException('ใส่รหัสผิดหลายครั้ง กรุณารอ 15 นาทีแล้วลองใหม่', 429);
    }
    // Counted before the slow hash, so guesses sent all at once are limited too.
    this.failures.set(
      key,
      failed && failed.until > now
        ? { count: failed.count + 1, until: failed.until }
        : { count: 1, until: now + WINDOW_MS },
    );

    const user = name
      ? await this.prisma.user.findUnique({ where: { username: name }, include: { role: true } })
      : null;
    const valid = await verifyPassword(password, user?.passwordHash);
    if (!valid || !user?.isActive) {
      throw new UnauthorizedException('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    }
    this.failures.delete(key);

    const token = randomBytes(32).toString('base64url');
    await this.prisma.session.create({
      data: {
        id: digest(token),
        userId: user.id,
        // A till stays signed in until someone signs it out.
        expiresAt: client === 'pos' ? null : new Date(now + WEB_SESSION_MS),
      },
    });
    return { token, user: this.describe(user) };
  }

  async userFor(token: string): Promise<AuthUser | null> {
    if (!token) return null;
    const session = await this.prisma.session.findUnique({
      where: { id: digest(token) },
      include: { user: { include: { role: true } } },
    });
    if (!session?.user.isActive) return null;
    if (session.expiresAt && session.expiresAt.getTime() < Date.now()) return null;
    return this.describe(session.user);
  }

  async logout(token: string) {
    await this.prisma.session.deleteMany({ where: { id: digest(token) } });
  }

  /** Creates the first admin from the environment; does nothing once that username exists. */
  async ensureAdmin() {
    for (const role of Object.values(ROLES)) {
      await this.prisma.role.upsert({ where: { code: role.code }, update: {}, create: role });
    }
    const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!username || !password) return;
    if (await this.prisma.user.findUnique({ where: { username } })) return;
    const role = await this.prisma.role.findUniqueOrThrow({ where: { code: 'ADMIN' } });
    await this.prisma.user.create({
      data: {
        name: username,
        username,
        passwordHash: await hashPassword(password),
        initials: username.slice(0, 2).toUpperCase(),
        meta: '',
        avatarBg: ROLES.ADMIN.badgeBg,
        avatarColor: ROLES.ADMIN.badgeColor,
        roleId: role.id,
      },
    });
  }

  private describe(user: {
    id: string;
    name: string;
    username: string | null;
    branchId: string | null;
    role: { code: string };
  }): AuthUser {
    return {
      id: user.id,
      name: user.name,
      username: user.username ?? '',
      // A role that is not recognised gets the narrowest one.
      role: user.role.code === 'ADMIN' || user.role.code === 'BRANCH' ? user.role.code : 'KITCHEN',
      branchId: user.branchId,
    };
  }
}
