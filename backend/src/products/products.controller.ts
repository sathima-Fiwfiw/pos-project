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
  ProductsService,
  type BulkImportProductInput,
  type CreateProductInput,
  type UpdateProductInput,
} from './products.service.js';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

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

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: UpdateProductInput) {
    return this.productsService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
}
