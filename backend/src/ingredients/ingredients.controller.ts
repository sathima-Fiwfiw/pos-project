import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  IngredientsService,
  type SaveIngredientInput,
} from './ingredients.service.js';

@ApiTags('ingredients')
@Controller('ingredients')
export class IngredientsController {
  constructor(private readonly ingredientsService: IngredientsService) {}

  @Get()
  findAll() {
    return this.ingredientsService.findAll();
  }

  @Post('import')
  importBulk(@Body() body: { items: SaveIngredientInput[] }) {
    return this.ingredientsService.importBulk(body?.items ?? []);
  }

  @Post()
  create(@Body() body: SaveIngredientInput) {
    return this.ingredientsService.create(body);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: Partial<SaveIngredientInput>) {
    return this.ingredientsService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ingredientsService.remove(id);
  }
}
