import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ALLOWED, PUBLIC } from './auth.decorators.js';
import { AuthService } from './auth.service.js';

export const bearer = (header: unknown) =>
  typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest();
    const user = await this.auth.userFor(bearer(request.headers.authorization));
    if (!user) throw new UnauthorizedException('กรุณาเข้าสู่ระบบ');
    request.user = user;
    const allowed = this.reflector.getAllAndOverride<string[]>(ALLOWED, targets) ?? [];
    if (user.role !== 'ADMIN' && !allowed.includes(user.role)) {
      throw new ForbiddenException('บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้');
    }
    return true;
  }
}
