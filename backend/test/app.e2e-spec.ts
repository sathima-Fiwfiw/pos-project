import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

// Prisma is faked so these tests never touch the database in .env.
const fakeModel = () => ({
  findMany: vi.fn().mockResolvedValue([]),
  findUnique: vi.fn().mockResolvedValue(null),
  create: vi.fn().mockImplementation(async ({ data }) => ({ id: 'new', ...data })),
  update: vi.fn().mockImplementation(async ({ where, data }) => ({ ...where, ...data })),
  delete: vi.fn(),
  deleteMany: vi.fn(),
  createMany: vi.fn(),
});

const fakePrisma = () => ({
  category: fakeModel(),
  product: fakeModel(),
  ingredient: fakeModel(),
  recipeItem: fakeModel(),
  $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
});

describe('POS API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: ReturnType<typeof fakePrisma>;
  const http = () => request(app.getHttpServer());

  beforeEach(async () => {
    prisma = fakePrisma();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('/ (GET)', () => {
    return http().get('/').expect(200).expect('Hello World!');
  });

  it('GET /products computes recipe cost and stock mode', async () => {
    const item = (quantity: number, unitCost: number) => ({
      quantity,
      ingredient: { unitCost },
    });
    prisma.product.findMany.mockResolvedValue([
      { id: 'a', isAvailable: true, recipeItems: [item(20, 0.35), item(3, 0.111)] },
      { id: 'b', isAvailable: true, recipeItems: [] },
      { id: 'c', isAvailable: false, recipeItems: [] },
    ]);

    const { body } = await http().get('/products').expect(200);

    expect(body.map((p: { recipeCost: number }) => p.recipeCost)).toEqual([7.33, 0, 0]);
    expect(body.map((p: { stockMode: string }) => p.stockMode)).toEqual([
      'ตัดสต็อกตามสูตร',
      'ขายหน้าร้าน',
      'ปิดขายชั่วคราว',
    ]);
  });

  it('POST /products rejects a negative price', async () => {
    await http().post('/products').send({ name: 'x', sku: 'x-1', price: -1 }).expect(400);
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('POST /products/import skips bad rows, updates by SKU, generates free SKUs', async () => {
    prisma.product.findMany.mockResolvedValueOnce([
      { id: 'p1', sku: 'DRK-001', name: 'ชาไทย', stockMode: 'ขายหน้าร้าน' },
      { id: 'p2', sku: 'IMP-001', name: 'เก่า', stockMode: 'ขายหน้าร้าน' },
    ]);

    prisma.product.update.mockResolvedValueOnce({ sku: 'DRK-001', name: 'ชาไทยเย็น' });

    const { body } = await http()
      .post('/products/import')
      .send({
        items: [
          { name: ' ', price: 10 },
          { name: 'ติดลบ', price: -5 },
          { name: 'ชาไทยเย็น', sku: 'drk-001', price: 65 },
          { name: 'เมนูใหม่', price: 50 },
        ],
      })
      .expect(201);

    expect(body).toMatchObject({ created: 1, updated: 1, skipped: 2 });
    expect(prisma.product.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'p1' } }),
    );
    expect(prisma.product.create.mock.calls[0][0].data.sku).toBe('IMP-002');
  });

  it('POST /recipes/import sums duplicates, matches units, reports unknowns', async () => {
    prisma.product.findMany.mockResolvedValueOnce([{ id: 'p1', name: 'ข้าวผัด' }]);
    prisma.ingredient.findMany.mockResolvedValueOnce([
      { id: 'rice', name: 'ข้าวสวย (g)', unit: 'g' },
    ]);

    const { body } = await http()
      .post('/recipes/import')
      .send({
        items: [
          {
            productName: 'ข้าวผัด',
            ingredients: [
              { name: 'ข้าวสวย', unit: 'กรัม', quantity: 100 },
              { name: 'ข้าวสวย', unit: 'g', quantity: 50 },
              { name: 'ไม่มีจริง', quantity: 1 },
            ],
          },
          { productName: 'เมนูผี', ingredients: [] },
        ],
      })
      .expect(201);

    expect(body).toMatchObject({
      updatedRecipes: 1,
      missingProducts: ['เมนูผี'],
      missingIngredients: ['ไม่มีจริง'],
    });
    expect(prisma.recipeItem.createMany).toHaveBeenCalledWith({
      data: [{ productId: 'p1', ingredientId: 'rice', quantity: 150 }],
    });
  });

  it('POST /recipes/import keeps the old recipe when no ingredient is valid', async () => {
    prisma.product.findMany.mockResolvedValueOnce([{ id: 'p1', name: 'ข้าวผัด' }]);

    await http()
      .post('/recipes/import')
      .send({
        items: [{ productName: 'ข้าวผัด', ingredients: [{ name: 'x', quantity: 1 }] }],
      })
      .expect(201);

    expect(prisma.recipeItem.deleteMany).not.toHaveBeenCalled();
  });

  it('POST /categories rejects a blank name', async () => {
    await http().post('/categories').send({ name: '  ' }).expect(400);
    expect(prisma.category.create).not.toHaveBeenCalled();
  });

  it('POST /categories with displayOrder 1 puts the new category first', async () => {
    prisma.category.findMany.mockResolvedValueOnce([{ id: 'old' }]);

    await http().post('/categories').send({ name: 'ใหม่', displayOrder: 1 }).expect(201);

    expect(prisma.category.update.mock.calls.map(([args]) => args)).toEqual([
      { where: { id: 'new' }, data: { displayOrder: 1 } },
      { where: { id: 'old' }, data: { displayOrder: 2 } },
    ]);
  });

  it('PUT /categories/reorder rejects an empty list', () => {
    return http().put('/categories/reorder').send({ orderedIds: [] }).expect(400);
  });

  it('DELETE /categories/:id returns 404 for an unknown id', async () => {
    await http().delete('/categories/nope').expect(404);
    expect(prisma.category.delete).not.toHaveBeenCalled();
  });

  // Rejection only: a successful upload would write a real file into uploads/.
  it('POST /uploads/product-image rejects a GIF', () => {
    return http()
      .post('/uploads/product-image')
      .send({ dataUrl: 'data:image/gif;base64,R0lGODlh' })
      .expect(400);
  });
});
