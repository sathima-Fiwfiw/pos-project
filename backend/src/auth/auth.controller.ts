import { BadRequestException, Body, Controller, Get, Headers, HttpCode, Ip, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Allow, CurrentUser, Public, type AuthUser } from './auth.decorators.js';
import { bearer } from './auth.guard.js';
import { AuthService } from './auth.service.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(
    @Body() body: { username?: unknown; password?: unknown; client?: unknown },
    @Ip() ip: string,
  ) {
    const { username, password, client } = body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || password.length > 128) {
      throw new BadRequestException('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
    }
    return this.auth.login(username, password, client === 'pos' ? 'pos' : 'web', ip);
  }

  @Allow('BRANCH', 'KITCHEN')
  @Get('session')
  session(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Allow('BRANCH', 'KITCHEN')
  @Post('logout')
  @HttpCode(204)
  async logout(@Headers('authorization') authorization: string | undefined) {
    await this.auth.logout(bearer(authorization));
  }
}
