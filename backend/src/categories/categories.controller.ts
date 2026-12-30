import { AllowBranch } from '../auth/auth.decorators.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CategoriesService,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from './categories.service.js';

@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @AllowBranch()
  @Get()
  findAll() {
    return this.categoriesService.findAll();
  }

  @Post()
  create(@Body() body: CreateCategoryInput) {
    return this.categoriesService.create(body);
  }

  @Put('reorder')
  reorder(@Body() body: { orderedIds: string[] }) {
    return this.categoriesService.reorder(body.orderedIds);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: UpdateCategoryInput) {
    return this.categoriesService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.categoriesService.remove(id);
  }
}
