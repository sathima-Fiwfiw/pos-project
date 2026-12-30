import 'dotenv/config';
import express from 'express';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';
import { AuthService } from './auth/auth.service.js';
import {
  getProductUploadsDir,
  getUploadsRootDir,
} from './uploads/uploads.service.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));
  app.enableCors();

  // Ensure local uploads directory exists and serve saved images statically
  getProductUploadsDir();
  app.use('/uploads', express.static(getUploadsRootDir()));

  const swaggerConfig = new DocumentBuilder()
    .setTitle('POS API')
    .setDescription(
      'Shared Backend API for POS Web (Back-office) and Mobile (Tablet)',
    )
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api', app, document);

  await app.get(AuthService).ensureAdmin();

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
