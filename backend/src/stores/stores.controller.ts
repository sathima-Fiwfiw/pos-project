import {
  Body,
  Controller,
  Delete,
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

  @Get()
  findAll() {
    return this.storesService.findAll();
  }

  @Post()
  createStore(@Body() body: CreateStoreInput) {
    return this.storesService.createStore(body);
  }

  @Patch(':id')
  updateStore(@Param('id') id: string, @Body() body: UpdateStoreInput) {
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
