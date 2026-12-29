import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AccountController } from './account/account.controller.js';
import { AccountService } from './account/account.service.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CategoriesController } from './categories/categories.controller.js';
import { CategoriesService } from './categories/categories.service.js';
import { IngredientsController } from './ingredients/ingredients.controller.js';
import { IngredientsService } from './ingredients/ingredients.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { PosRegisterController } from './pos-register.controller.js';
import { ProductsController } from './products/products.controller.js';
import { ProductsService } from './products/products.service.js';
import { RecipesController } from './recipes/recipes.controller.js';
import { RecipesService } from './recipes/recipes.service.js';
import { StoresController } from './stores/stores.controller.js';
import { StoresService } from './stores/stores.service.js';
import { UploadsController } from './uploads/uploads.controller.js';
import { UploadsService } from './uploads/uploads.service.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    PrismaModule,
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),
  ],
  controllers: [
    AppController,
    PosRegisterController,
    CategoriesController,
    ProductsController,
    IngredientsController,
    RecipesController,
    StoresController,
    AccountController,
    UploadsController,
  ],
  providers: [
    AppService,
    CategoriesService,
    ProductsService,
    IngredientsService,
    RecipesService,
    StoresService,
    AccountService,
    UploadsService,
  ],
})
export class AppModule {}
