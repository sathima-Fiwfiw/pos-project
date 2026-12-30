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
  ProductsService,
  type BulkImportProductInput,
  type CreateProductInput,
  type UpdateProductInput,
} from './products.service.js';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @AllowBranch()
  @Get()
  findAll() {
    return this.productsService.findAll();
  }

  @Post('import')
  importBulk(@Body() body: { items: BulkImportProductInput[] }) {
    return this.productsService.importBulk(body?.items ?? []);
  }

  @Post()
  create(@Body() body: CreateProductInput) {
    return this.productsService.create(body);
  }

  // A branch may only mark a menu sold out or back on sale.
  @AllowBranch()
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: UpdateProductInput,
    @CurrentUser() user: AuthUser,
  ) {
    if (user.role !== 'ADMIN' && Object.keys(body ?? {}).join() !== 'isAvailable') {
      throw new ForbiddenException('บัญชีสาขาตั้งได้แค่ของหมดหรือกลับมาขาย');
    }
    return this.productsService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
}
