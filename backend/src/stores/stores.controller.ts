import { AllowBranch, CurrentUser, type AuthUser } from '../auth/auth.decorators.js';
import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  StoresService,
  type BulkCreateTablesInput,
  type CreateStoreInput,
  type SaveTableInput,
  type UpdateStoreInput,
} from './stores.service.js';

@ApiTags('stores')
@Controller('stores')
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @AllowBranch()
  @Get()
  findAll() {
    return this.storesService.findAll();
  }

  @Post()
  createStore(@Body() body: CreateStoreInput) {
    return this.storesService.createStore(body);
  }

  // A branch may only report its own shop as open or closed.
  @AllowBranch()
  @Patch(':id')
  updateStore(
    @Param('id') id: string,
    @Body() body: UpdateStoreInput,
    @CurrentUser() user: AuthUser,
  ) {
    if (
      user.role !== 'ADMIN' &&
      (id !== user.branchId || Object.keys(body ?? {}).join() !== 'isOpen')
    ) {
      throw new ForbiddenException('บัญชีสาขาเปิดปิดได้เฉพาะร้านของตัวเอง');
    }
    return this.storesService.updateStore(id, body);
  }

  @Delete(':id')
  removeStore(@Param('id') id: string) {
    return this.storesService.removeStore(id);
  }

  @Get(':storeId/tables')
  findTables(@Param('storeId') storeId: string) {
    return this.storesService.findTables(storeId);
  }

  @Post(':storeId/tables')
  createTable(
    @Param('storeId') storeId: string,
    @Body() body: SaveTableInput,
  ) {
    return this.storesService.createTable(storeId, body);
  }

  @Post(':storeId/tables/bulk')
  createTablesBulk(
    @Param('storeId') storeId: string,
    @Body() body: BulkCreateTablesInput,
  ) {
    return this.storesService.createTablesBulk(storeId, body);
  }

  @Patch(':storeId/tables/:tableId')
  updateTable(
    @Param('storeId') storeId: string,
    @Param('tableId') tableId: string,
    @Body() body: Partial<SaveTableInput>,
  ) {
    return this.storesService.updateTable(storeId, tableId, body);
  }

  @Delete(':storeId/tables/:tableId')
  removeTable(
    @Param('storeId') storeId: string,
    @Param('tableId') tableId: string,
  ) {
    return this.storesService.removeTable(storeId, tableId);
  }
}
