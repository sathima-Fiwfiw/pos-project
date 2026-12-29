import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  RecipesService,
  type ImportRecipeInput,
  type RecipeItemInput,
} from './recipes.service.js';

@ApiTags('recipes')
@Controller('recipes')
export class RecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  @Get()
  findAll() {
    return this.recipesService.findAll();
  }

  @Post('import')
  importBulk(@Body() body: { items: ImportRecipeInput[] }) {
    return this.recipesService.importBulk(body?.items ?? []);
  }

  @Put(':productId')
  replaceRecipe(
    @Param('productId') productId: string,
    @Body() body: { items: RecipeItemInput[] },
  ) {
    return this.recipesService.replaceRecipe(productId, body.items ?? []);
  }
}
