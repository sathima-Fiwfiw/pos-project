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
  updateMany: vi.fn().mockResolvedValue({ count: 1 }),
  delete: vi.fn(),
  deleteMany: vi.fn(),
  createMany: vi.fn(),
});

const fakePrisma = () => ({
  category: fakeModel(),
  stockReceipt: fakeModel(),
  product: fakeModel(),
  ingredient: fakeModel(),
  recipeItem: fakeModel(),
  posRegister: fakeModel(),
  branch: fakeModel(),
  diningTable: fakeModel(),
  user: fakeModel(),
  role: fakeModel(),
  kitchenTicket: { ...fakeModel(), upsert: vi.fn() },
  // Every request below signs in as an admin unless a test says otherwise.
  session: {
    ...fakeModel(),
    findUnique: vi.fn().mockResolvedValue({
      expiresAt: null,
      user: { id: 'u1', name: 'admin', username: 'admin', isActive: true, branchId: null, role: { code: 'ADMIN' } },
    }),
  },
  $executeRaw: vi.fn(),
  // Takes both forms Prisma does: a list of queries, or a callback given the client.
  $transaction: vi.fn(function (this: unknown, ops: Promise<unknown>[] | ((tx: unknown) => unknown)) {
    return typeof ops === 'function' ? ops(this) : Promise.all(ops);
  }),
});

describe('POS API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: ReturnType<typeof fakePrisma>;
  const http = () => request.agent(app.getHttpServer()).set('Authorization', 'Bearer test');
  const anonymous = () => request(app.getHttpServer());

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

  it('POST /uploads/product-image rejects an empty payload', () => {
    return http().post('/uploads/product-image').send({ dataUrl: '' }).expect(400);
  });

  it('PATCH /products/:id toggles availability and returns 404 when missing', async () => {
    await http().patch('/products/missing').send({ isAvailable: false }).expect(404);

    prisma.product.findUnique.mockResolvedValueOnce({
      id: 'p1',
      sku: 'DRK-001',
      name: 'ชาไทย',
      price: 55,
      isAvailable: true,
      categoryId: null,
      imageUrl: null,
    });

    await http().patch('/products/p1').send({ isAvailable: false }).expect(200);

    expect(prisma.product.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'p1' },
        data: expect.objectContaining({
          isAvailable: false,
          stockMode: 'ปิดขายชั่วคราว',
        }),
      }),
    );
  });

  it('DELETE /products/:id returns 404 for an unknown id', async () => {
    await http().delete('/products/nope').expect(404);
    expect(prisma.product.delete).not.toHaveBeenCalled();
  });

  it('POST /ingredients creates valid ingredient and rejects blank name', async () => {
    await http().post('/ingredients').send({ name: '   ' }).expect(400);
    expect(prisma.ingredient.create).not.toHaveBeenCalled();

    await http()
      .post('/ingredients')
      .send({ name: 'น้ำปลา', unit: 'ml', unitCost: 0.055, stockQty: 1000 })
      .expect(201);

    expect(prisma.ingredient.create).toHaveBeenCalledWith({
      data: {
        name: 'น้ำปลา',
        unit: 'ml',
        unitCost: 0.055,
        stockQty: 1000,
        minQty: null,
        isActive: true,
      },
    });
  });

  it('PATCH /ingredients/:id updates cost and returns 404 when missing', async () => {
    await http().patch('/ingredients/missing').send({ unitCost: 1.5 }).expect(404);

    prisma.ingredient.findUnique.mockResolvedValueOnce({
      id: 'i1',
      name: 'เกลือป่น',
      unit: 'g',
      unitCost: 0.01,
      stockQty: 500,
      isActive: true,
    });

    await http().patch('/ingredients/i1').send({ unitCost: 0.0112 }).expect(200);

    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'i1' },
      data: expect.objectContaining({ unitCost: 0.0112 }),
    });
  });

  it('POST /ingredients/:id/receive adds stock and averages the cost', async () => {
    await http().post('/ingredients/i1/receive').send({ quantity: 0, totalCost: 10 }).expect(400);
    await http().post('/ingredients/i1/receive').send({ quantity: 10 }).expect(400);
    await http().post('/ingredients/missing/receive').send({ quantity: 1, totalCost: 1 }).expect(404);
    expect(prisma.ingredient.update).not.toHaveBeenCalled();

    // 1,000 g at 0.15 in stock, then 1,000 g bought for 180 baht
    prisma.ingredient.findUnique.mockResolvedValueOnce({ id: 'i1', stockQty: 1000, unitCost: 0.15 });
    expect(prisma.stockReceipt.create).not.toHaveBeenCalled();
    await http().post('/ingredients/i1/receive').send({ quantity: 1000, totalCost: 180 }).expect(201);
    expect(prisma.stockReceipt.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ ingredientId: 'i1', quantity: 1000, totalCost: 180 }),
    });
    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'i1' },
      data: { stockQty: 2000, unitCost: 0.165 },
    });
  });

  it('POST /ingredients/receive takes a whole delivery and rejects it whole', async () => {
    const good = { ingredientId: 'i1', quantity: 10, totalCost: 20 };
    await http().post('/ingredients/receive').send({ items: [] }).expect(400);
    await http()
      .post('/ingredients/receive')
      .send({ items: [good, { ...good, quantity: 0 }] })
      .expect(400);
    expect(prisma.stockReceipt.create).not.toHaveBeenCalled();

    prisma.ingredient.findUnique
      .mockResolvedValueOnce({ id: 'i1', stockQty: 0, unitCost: 0 })
      .mockResolvedValueOnce({ id: 'i1', stockQty: 10, unitCost: 2 });
    await http().post('/ingredients/receive').send({ items: [good, good] }).expect(201);
    expect(prisma.stockReceipt.create).toHaveBeenCalledTimes(2);
    expect(prisma.ingredient.update).toHaveBeenLastCalledWith({
      where: { id: 'i1' },
      data: { stockQty: 20, unitCost: 2 },
    });
  });

  it('PUT /recipes/:productId refuses to touch the recipe on a bad body', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 'p1' });
    const item = { ingredientId: 'i1', quantity: 1 };

    await http().put('/recipes/p1').send({}).expect(400);
    await http().put('/recipes/p1').send({ items: [{ quantity: 1 }] }).expect(400);
    // The ingredient does not exist.
    await http().put('/recipes/p1').send({ items: [item] }).expect(400);
    expect(prisma.recipeItem.deleteMany).not.toHaveBeenCalled();

    await http().put('/recipes/p1').send({ items: [] }).expect(200);
    expect(prisma.recipeItem.deleteMany).toHaveBeenCalledWith({ where: { productId: 'p1' } });
  });

  it('POST /products/import treats a blank price as no price', async () => {
    await http()
      .post('/products/import')
      .send({ items: [{ name: 'ไม่มีราคา', price: '' }] })
      .expect(201);
    expect(prisma.product.create.mock.calls[0][0].data).toMatchObject({
      price: 0,
      isAvailable: false,
    });
  });

  it('DELETE /ingredients/:id removes ingredient and returns 404 when missing', async () => {
    await http().delete('/ingredients/missing').expect(404);
    expect(prisma.ingredient.delete).not.toHaveBeenCalled();

    prisma.ingredient.findUnique.mockResolvedValueOnce({ id: 'i1', name: 'พริกป่น' });
    await http().delete('/ingredients/i1').expect(200);
    expect(prisma.ingredient.delete).toHaveBeenCalledWith({ where: { id: 'i1' } });
  });

  it('POST /ingredients/import creates new, updates existing, and skips invalid rows', async () => {
    prisma.ingredient.findMany.mockResolvedValueOnce([{ id: 'i1', name: 'ข้าวสวย' }]);

    const { body } = await http()
      .post('/ingredients/import')
      .send({
        items: [
          { name: ' ', unitCost: 1 },
          { name: 'ติดลบ', unitCost: -2 },
          { name: 'ข้าวสวย', unit: 'g', unitCost: 0.04, stockQty: 2000 },
          { name: 'กระเทียม', unit: 'g', unitCost: 0.12, stockQty: 500 },
        ],
      })
      .expect(201);

    expect(body).toMatchObject({ created: 1, updated: 1, skipped: 2 });
    expect(prisma.ingredient.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'i1' } }),
    );
    expect(prisma.ingredient.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ name: 'กระเทียม', unitCost: 0.12 }),
      }),
    );
  });

  it('PUT /recipes/:productId replaces items and returns 404 for unknown product', async () => {
    await http().put('/recipes/missing').send({ items: [] }).expect(404);

    prisma.product.findUnique.mockResolvedValueOnce({ id: 'p1', name: 'ชาไทย' });
    prisma.ingredient.findMany.mockResolvedValueOnce([{ id: 'i1' }]);
    await http()
      .put('/recipes/p1')
      .send({
        items: [
          { ingredientId: 'i1', quantity: 15 },
          { ingredientId: 'i2', quantity: -5 },
        ],
      })
      .expect(200);

    expect(prisma.recipeItem.deleteMany).toHaveBeenCalledWith({ where: { productId: 'p1' } });
    expect(prisma.recipeItem.createMany).toHaveBeenCalledWith({
      data: [{ productId: 'p1', ingredientId: 'i1', quantity: 15 }],
    });
  });

  it('POST /pos-registers creates a register and PUT /pos-registers validates and saves snapshots', async () => {
    const regId = '11111111-2222-3333-4444-555555555555';
    prisma.posRegister.create.mockResolvedValueOnce({ id: regId });

    const created = await http().post('/pos-registers').expect(201);
    expect(created.body).toEqual({ id: regId });

    // Missing/bad Authorization header -> 404
    await http().put('/pos-registers').send({}).expect(404);

    // Invalid body -> 400
    await http()
      .put('/pos-registers')
      .set('x-register-id', regId)
      .send({ book: 'bad', sales: [] })
      .expect(400);

    // Unknown register id (findUnique returns null) -> 404
    prisma.posRegister.findUnique.mockResolvedValueOnce(null);
    await http()
      .put('/pos-registers')
      .set('x-register-id', regId)
      .send({ book: { table: '1', bills: {} }, sales: [] })
      .expect(404);

    // Valid snapshot -> 204
    prisma.posRegister.findUnique.mockResolvedValueOnce({
      id: regId,
      book: { table: '', bills: {} },
      sales: [],
    });
    await http()
      .put('/pos-registers')
      .set('x-register-id', regId)
      .send({
        book: { table: '1', bills: {} },
        sales: [{ id: 'sale-1', total: 120 }],
      })
      .expect(204);
  });

  it('GET /account/overview returns formatted branches and users', async () => {
    prisma.branch.findMany.mockResolvedValueOnce([
      {
        id: 'b1',
        code: 'HQ',
        name: 'สาขาหลัก',
        terminalInfo: '2 เครื่อง',
        status: 'active',
        _count: { users: 3 },
      },
    ]);
    prisma.user.findMany.mockResolvedValueOnce([
      {
        id: 'u1',
        initials: 'กข',
        avatarBg: '#FFF7ED',
        avatarColor: '#EA580C',
        name: 'สมชาย',
        meta: 'สาขาหลัก',
        role: { label: 'Owner', badgeBg: '#FEF3C7', badgeColor: '#92400E' },
      },
    ]);

    const { body } = await http().get('/account/overview').expect(200);
    expect(prisma.branch.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { code: { notIn: ['BR-CBR', 'BR-CNX'] } } }),
    );
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [{ branchId: null }, { branch: { code: { notIn: ['BR-CBR', 'BR-CNX'] } } }],
        },
      }),
    );
    expect(body.branches[0]).toMatchObject({ code: 'HQ', staffCount: 3, status: 'active' });
    expect(body.users[0]).toMatchObject({ name: 'สมชาย', roleLabel: 'Owner' });
  });

  it('POST /ingredients/import preserves existing stockQty when blank in Excel', async () => {
    prisma.ingredient.findMany.mockResolvedValueOnce([{ id: 'i1', name: 'ข้าวสวย' }]);

    await http()
      .post('/ingredients/import')
      .send({
        items: [
          { name: 'ข้าวสวย', unit: 'g', unitCost: 0.055 },
          { name: 'เกลือป่น', unit: 'g', unitCost: 0.0112 },
        ],
      })
      .expect(201);

    const updateArgs = prisma.ingredient.update.mock.calls[0][0];
    expect(updateArgs.where).toEqual({ id: 'i1' });
    expect(updateArgs.data).not.toHaveProperty('stockQty');
    expect(prisma.ingredient.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ name: 'เกลือป่น', stockQty: 0 }),
      }),
    );
  });

  it('POST /products/import preserves existing price & availability when blank, sets new unpriced items to 0 & unavailable', async () => {
    prisma.product.findMany.mockResolvedValueOnce([
      {
        id: 'p1',
        sku: 'NDL-001',
        name: 'ข้าวผัดหมู',
        price: 65,
        isAvailable: true,
        stockMode: 'ขายหน้าร้าน',
        categoryId: 'cat-1',
      },
    ]);
    prisma.product.update.mockResolvedValueOnce({
      id: 'p1',
      sku: 'NDL-001',
      name: 'ข้าวผัดหมู',
    });

    await http()
      .post('/products/import')
      .send({
        items: [
          { name: 'ข้าวผัดหมู' },
          { name: 'เมนูใหม่ยังไม่ใส่ราคา' },
        ],
      })
      .expect(201);

    expect(prisma.product.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'p1' },
        data: expect.objectContaining({
          price: 65,
          isAvailable: true,
          categoryId: 'cat-1',
        }),
      }),
    );
    expect(prisma.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'เมนูใหม่ยังไม่ใส่ราคา',
          price: 0,
          isAvailable: false,
          stockMode: 'ปิดขายชั่วคราว',
        }),
      }),
    );
  });

  it('returns 409 Conflict with Thai message on duplicate category name, product SKU, or ingredient name', async () => {
    prisma.category.findUnique.mockResolvedValueOnce({ id: 'c1', name: 'เครื่องดื่ม' });
    const catRes = await http()
      .post('/categories')
      .send({ name: 'เครื่องดื่ม' })
      .expect(409);
    expect(catRes.body.message).toContain('เครื่องดื่ม');

    prisma.product.findUnique.mockResolvedValueOnce({ id: 'p1', sku: 'DRK-001' });
    const prodRes = await http()
      .post('/products')
      .send({ name: 'ชาใหม่', sku: 'drk-001', price: 50, category: 'เครื่องดื่ม' })
      .expect(409);
    expect(prodRes.body.message).toContain('DRK-001');

    prisma.ingredient.findUnique.mockResolvedValueOnce({ id: 'i1', name: 'น้ำปลา' });
    const ingRes = await http()
      .post('/ingredients')
      .send({ name: 'น้ำปลา', unit: 'ml', unitCost: 0.05 })
      .expect(409);
    expect(ingRes.body.message).toContain('น้ำปลา');
  });

  it('rejects negative price, unitCost, and stockQty on update/create with 400', async () => {
    prisma.product.findUnique.mockResolvedValueOnce({
      id: 'p1',
      sku: 'DRK-001',
      name: 'ชาไทย',
      price: 55,
      isAvailable: true,
      categoryId: null,
      imageUrl: null,
    });
    await http().patch('/products/p1').send({ price: -1 }).expect(400);
    expect(prisma.product.update).not.toHaveBeenCalled();

    await http()
      .post('/ingredients')
      .send({ name: 'น้ำตาล', unitCost: -1, stockQty: 10 })
      .expect(400);
    await http()
      .post('/ingredients')
      .send({ name: 'น้ำตาล', unitCost: 1, stockQty: -5 })
      .expect(400);

    prisma.ingredient.findUnique.mockResolvedValueOnce({
      id: 'i1',
      name: 'น้ำตาล',
      unit: 'g',
      unitCost: 0.03,
      stockQty: 500,
      isActive: true,
    });
    await http().patch('/ingredients/i1').send({ stockQty: -1 }).expect(400);
    expect(prisma.ingredient.update).not.toHaveBeenCalled();
  });

  it('DELETE /categories/:id blocks deletion when category still has products (409)', async () => {
    prisma.category.findUnique.mockResolvedValueOnce({
      id: 'c1',
      name: 'ก๋วยเตี๋ยว',
      _count: { products: 5 },
    });

    const res = await http().delete('/categories/c1').expect(409);
    expect(res.body.message).toContain('ก๋วยเตี๋ยว');
    expect(res.body.message).toContain('5');
    expect(prisma.category.delete).not.toHaveBeenCalled();
  });

  it('GET /pos-registers/sales aggregates revenue, voids, open bills, and payment methods', async () => {
    prisma.posRegister.findMany.mockResolvedValueOnce([
      {
        id: 'reg-1',
        updatedAt: new Date('2026-12-29T10:00:00Z'),
        book: {
          table: '1',
          bills: {
            '1': { items: [{ name: 'ก๋วยเตี๋ยว', qty: 1, price: 60 }], discount: 0 },
          },
        },
        sales: [
          {
            id: 's1',
            time: 1000,
            table: '2',
            items: [{ name: 'ข้าวผัดหมู', qty: 2, price: 60 }],
            total: 120,
            discount: 0,
            method: 'เงินสด',
          },
          {
            id: 's2',
            time: 2000,
            table: '3',
            items: [{ name: 'ชาไทย', qty: 1, price: 50 }],
            total: 50,
            discount: 0,
            method: 'โอน',
            voided: { time: 2500, reason: 'สั่งผิด', by: 'แคชเชียร์' },
          },
        ],
      },
    ]);

    const { body } = await http().get('/pos-registers/sales').expect(200);
    expect(body.summary).toMatchObject({
      totalRevenue: 120,
      billCount: 1,
      voidCount: 1,
      voidTotal: 50,
      averageBill: 120,
      openBillsCount: 1,
      byMethod: { เงินสด: { count: 1, total: 120 } },
    });
    expect(body.sales.map((s: { id: string }) => s.id)).toEqual(['s2', 's1']);
  });

  it('PUT /pos-registers deducts ingredient stock once per sale, avoids equal-split double deduction, and restocks on void', async () => {
    const regId = '11111111-2222-3333-4444-555555555555';
    const recipeProducts = [
      {
        id: 'prod-tea',
        name: 'ชาไทยเย็น',
        recipeItems: [
          {
            ingredientId: 'ing-tea',
            quantity: 15,
            ingredient: { id: 'ing-tea', stockQty: 1000 },
          },
          {
            ingredientId: 'ing-milk',
            quantity: 30,
            ingredient: { id: 'ing-milk', stockQty: 50 },
          },
        ],
      },
    ];

    const sale1 = {
      id: '#1001',
      time: 1000,
      table: '1',
      items: [{ remoteId: 'prod-tea', name: 'ชาไทยเย็น', qty: 2, price: 55 }],
      total: 110,
      discount: 0,
      method: 'เงินสด',
    };

    // 1) New sale deducts 2 * 15 = 30g tea (1000->970) and 2 * 30 = 60ml milk clamped to 0 (50->0)
    prisma.posRegister.findUnique.mockResolvedValueOnce({ id: regId, sales: [] });
    prisma.product.findMany.mockResolvedValueOnce(recipeProducts);

    await http()
      .put('/pos-registers')
      .set('x-register-id', regId)
      .send({ book: { table: '', bills: {} }, sales: [sale1] })
      .expect(204);

    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'ing-tea' },
      data: { stockQty: 970 },
    });
    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'ing-milk' },
      data: { stockQty: 0 },
    });

    // 2) Re-syncing the same sale must NOT deduct again
    prisma.ingredient.update.mockClear();
    prisma.posRegister.findUnique.mockResolvedValueOnce({ id: regId, sales: [sale1] });
    await http()
      .put('/pos-registers')
      .set('x-register-id', regId)
      .send({ book: { table: '', bills: {} }, sales: [sale1] })
      .expect(204);
    expect(prisma.ingredient.update).not.toHaveBeenCalled();

    // 3) Equal-split 2nd share ("หารเท่า คนที่ 2/2") must NOT double-deduct
    const share1 = {
      id: '#2001',
      time: 2000,
      table: '2',
      items: [{ remoteId: 'prod-tea', name: 'ชาไทยเย็น', qty: 1, price: 55 }],
      total: 28,
      discount: 0,
      method: 'เงินสด',
      share: 'หารเท่า คนที่ 1/2',
    };
    const share2 = {
      ...share1,
      id: '#2002',
      total: 27,
      paidBefore: 28,
      share: 'หารเท่า คนที่ 2/2',
    };
    prisma.posRegister.findUnique.mockResolvedValueOnce({ id: regId, sales: [sale1] });
    prisma.product.findMany.mockResolvedValueOnce(recipeProducts);
    await http()
      .put('/pos-registers')
      .set('x-register-id', regId)
      .send({ book: { table: '', bills: {} }, sales: [sale1, share1, share2] })
      .expect(204);
    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'ing-tea' },
      data: { stockQty: 985 },
    });

    // 4) Voiding sale1 restocks +30g tea (970 -> 1000)
    prisma.ingredient.update.mockClear();
    prisma.posRegister.findUnique.mockResolvedValueOnce({ id: regId, sales: [sale1] });
    prisma.product.findMany.mockResolvedValueOnce([
      {
        id: 'prod-tea',
        name: 'ชาไทยเย็น',
        recipeItems: [
          {
            ingredientId: 'ing-tea',
            quantity: 15,
            ingredient: { id: 'ing-tea', stockQty: 970 },
          },
        ],
      },
    ]);
    await http()
      .put('/pos-registers')
      .set('x-register-id', regId)
      .send({
        book: { table: '', bills: {} },
        sales: [{ ...sale1, voided: { time: 3000, reason: 'สั่งผิด', by: 'แคชเชียร์' } }],
      })
      .expect(204);
    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'ing-tea' },
      data: { stockQty: 1000 },
    });
  });

  it('PUT /pos-registers deducts by product name fallback, handles itemised splits, and ignores menus without recipes', async () => {
    const regId = '11111111-2222-3333-4444-555555555555';
    prisma.posRegister.findUnique.mockResolvedValueOnce({ id: regId, sales: [] });
    prisma.product.findMany.mockResolvedValueOnce([
      {
        id: 'prod-noodle',
        name: 'ก๋วยเตี๋ยวหมูน้ำใส',
        recipeItems: [
          {
            ingredientId: 'ing-pork',
            quantity: 50,
            ingredient: { id: 'ing-pork', stockQty: 500 },
          },
        ],
      },
      {
        id: 'prod-water',
        name: 'น้ำเปล่า',
        recipeItems: [],
      },
    ]);

    await http()
      .put('/pos-registers')
      .set('x-register-id', regId)
      .send({
        book: { table: '', bills: {} },
        sales: [
          {
            id: '#split-a',
            time: 1000,
            table: '1',
            items: [
              { name: 'ก๋วยเตี๋ยวหมูน้ำใส', qty: 1, price: 60 },
              { name: 'น้ำเปล่า', qty: 2, price: 15 },
            ],
            total: 90,
            discount: 0,
            method: 'เงินสด',
          },
          {
            id: '#split-b',
            time: 1500,
            table: '1',
            items: [{ name: 'ก๋วยเตี๋ยวหมูน้ำใส', qty: 2, price: 60 }],
            total: 120,
            discount: 0,
            method: 'โอน',
          },
        ],
      })
      .expect(204);

    // Total deducted across both itemised split bills: (1 + 2) * 50g = 150g (500 -> 350)
    expect(prisma.ingredient.update).toHaveBeenCalledTimes(1);
    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'ing-pork' },
      data: { stockQty: 350 },
    });
  });

  it('PUT /pos-registers returns only what an oversold bill took, and counts shares as one bill', async () => {
    const regId = '123e4567-e89b-12d3-a456-426614174000';
    let stock = 10;
    let saved: unknown[] = [];
    prisma.posRegister.findUnique.mockImplementation(async () => ({ id: regId, sales: saved }));
    prisma.posRegister.update.mockImplementation(async ({ data }: { data: { sales: unknown[] } }) => {
      saved = data.sales;
    });
    prisma.product.findMany.mockImplementation(async () => [
      {
        id: 'p1',
        name: 'ชา',
        recipeItems: [{ ingredientId: 'i1', quantity: 1, ingredient: { id: 'i1', stockQty: stock } }],
      },
    ]);
    prisma.ingredient.update.mockImplementation(async ({ data }: { data: { stockQty: number } }) => {
      stock = data.stockQty;
    });
    const put = (sales: unknown[]) =>
      http()
        .put('/pos-registers')
        .set('x-register-id', regId)
        .send({ book: { table: '', bills: {} }, sales })
        .expect(204);
    const sale = (id: string, qty: number, extra = {}) => ({
      id,
      time: Number(id),
      items: [{ remoteId: 'p1', name: 'ชา', qty }],
      ...extra,
    });
    const voided = { voided: { time: 9, reason: 'x', by: 'y' } };

    await put([sale('1', 30)]);
    expect(stock).toBe(0);
    await put([sale('1', 30, voided)]);
    expect(stock).toBe(10);

    const first = sale('2', 4, { billId: 'b', share: 'คนที่ 1/3' });
    const second = sale('3', 4, { billId: 'b', share: 'คนที่ 2/3', paidBefore: 5 });
    await put([first]);
    await put([second, first]);
    expect(stock).toBe(6);
    await put([second, { ...first, ...voided }]);
    expect(stock).toBe(6);
    // Paying what is left in one go is still the same food.
    const rest = sale('4', 4, { billId: 'b', paidBefore: 5 });
    await put([rest, second]);
    expect(stock).toBe(6);
    await put([{ ...rest, ...voided }, { ...second, ...voided }]);
    expect(stock).toBe(10);

    // The sales report counts a shared bill's food once.
    await put([rest, second]);
    prisma.posRegister.findMany.mockResolvedValueOnce([
      { id: regId, book: { bills: {} }, sales: saved, updatedAt: new Date() },
    ]);
    const report = await http().get('/pos-registers/sales').expect(200);
    expect(report.body.sales.filter((s: { countsItems: boolean }) => s.countsItems)).toHaveLength(1);
  });

  it('POST/PATCH/DELETE /stores handles creation with initial tables, duplicate code 409, rate validation, and last-store protection', async () => {
    // Reject blank store name
    await http().post('/stores').send({ name: '  ' }).expect(400);

    // Reject invalid VAT > 100
    prisma.branch.findMany.mockResolvedValueOnce([]);
    await http().post('/stores').send({ name: 'Mellow Cafe', vatRate: 150 }).expect(400);

    // Create store with 3 initial tables
    prisma.branch.findMany.mockResolvedValueOnce([{ code: 'HQ' }]);
    await http()
      .post('/stores')
      .send({ name: 'Mellow Cafe', code: 'mellow', initialTableCount: 3 })
      .expect(201);
    expect(prisma.branch.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ name: 'Mellow Cafe', code: 'MELLOW' }),
      }),
    );
    expect(prisma.diningTable.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ branchId: 'new', name: '1', displayOrder: 1 }),
        expect.objectContaining({ branchId: 'new', name: '2', displayOrder: 2 }),
        expect.objectContaining({ branchId: 'new', name: '3', displayOrder: 3 }),
      ],
    });

    // Reject duplicate code
    prisma.branch.findMany.mockResolvedValueOnce([{ code: 'MELLOW' }]);
    await http()
      .post('/stores')
      .send({ name: 'ร้านซ้ำ', code: 'mellow' })
      .expect(409);

    // Block deleting the last remaining store
    prisma.branch.findUnique.mockResolvedValueOnce({ id: 'b1', name: 'สาขาหลัก' });
    prisma.branch.findMany.mockResolvedValueOnce([{ id: 'b1' }]);
    await http().delete('/stores/b1').expect(409);
    expect(prisma.branch.delete).not.toHaveBeenCalled();
    // Hidden branches do not count as remaining stores.
    const visible = { code: { notIn: ['BR-CBR', 'BR-CNX'] } };
    expect(prisma.branch.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: visible }),
    );

    await http().get('/stores').expect(200);
    expect(prisma.branch.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: visible }),
    );
  });

  it('POST/DELETE /stores/:storeId/tables prevents duplicate names, bulk-creates next free numbers, and deletes tables', async () => {
    // Duplicate table name in same store -> 409
    prisma.branch.findUnique.mockResolvedValueOnce({ id: 'b1' });
    prisma.diningTable.findMany.mockResolvedValueOnce([
      { id: 't1', name: 'A1', displayOrder: 1 },
    ]);
    await http()
      .post('/stores/b1/tables')
      .send({ name: 'a1', seats: 4 })
      .expect(409);

    // Bulk add skips existing "A1" and creates "A2", "A3"
    prisma.branch.findUnique.mockResolvedValueOnce({ id: 'b1' });
    prisma.diningTable.findMany.mockResolvedValueOnce([
      { name: 'A1', displayOrder: 1 },
    ]);
    await http()
      .post('/stores/b1/tables/bulk')
      .send({ count: 2, prefix: 'A', zone: 'ในร้าน', seats: 4 })
      .expect(201);
    expect(prisma.diningTable.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ branchId: 'b1', name: 'A2', zone: 'ในร้าน', seats: 4 }),
        expect.objectContaining({ branchId: 'b1', name: 'A3', zone: 'ในร้าน', seats: 4 }),
      ],
    });

    // Delete table -> 200 (and 404 when missing)
    prisma.diningTable.findUnique.mockResolvedValueOnce(null);
    await http().delete('/stores/b1/tables/nope').expect(404);

    // An open store keeps its tables.
    prisma.diningTable.findUnique.mockResolvedValueOnce({ id: 't1', branchId: 'b1' });
    prisma.branch.findUnique.mockResolvedValueOnce({ id: 'b1', status: 'active', isOpen: true });
    await http().delete('/stores/b1/tables/t1').expect(409);
    expect(prisma.diningTable.delete).not.toHaveBeenCalled();

    // Closed on the POS: the same store can delete.
    prisma.diningTable.findUnique.mockResolvedValueOnce({ id: 't1', branchId: 'b1' });
    prisma.branch.findUnique.mockResolvedValueOnce({ id: 'b1', status: 'active', isOpen: false });
    await http().delete('/stores/b1/tables/t1').expect(200);

    prisma.diningTable.findUnique.mockResolvedValueOnce({ id: 't1', branchId: 'b1' });
    prisma.branch.findUnique.mockResolvedValueOnce({ id: 'b1', status: 'setup' });
    await http().delete('/stores/b1/tables/t1').expect(200);
    expect(prisma.diningTable.delete).toHaveBeenCalledWith({ where: { id: 't1' } });
  });

  const signedInAs = (role: string, over: object = {}) =>
    prisma.session.findUnique.mockResolvedValue({
      expiresAt: null,
      user: { id: 'u2', name: 'shop', username: 'shop', isActive: true, branchId: 'b1', role: { code: role } },
      ...over,
    });

  it('refuses every data route without a session', async () => {
    await anonymous().get('/products').expect(401);
    await anonymous().get('/pos-registers/sales').expect(401);
    await anonymous().post('/categories').send({ name: 'x' }).expect(401);
    await anonymous().delete('/stores/b1').expect(401);
    await anonymous().get('/users').expect(401);
  });

  it('refuses an expired session and a disabled account', async () => {
    signedInAs('ADMIN', { expiresAt: new Date(0) });
    await http().get('/products').expect(401);
    prisma.session.findUnique.mockResolvedValue({
      expiresAt: null,
      user: { id: 'u2', name: 'x', username: 'x', isActive: false, branchId: null, role: { code: 'ADMIN' } },
    });
    await http().get('/products').expect(401);
  });

  it('lets a branch account sell but not manage', async () => {
    signedInAs('BRANCH');
    await http().get('/products').expect(200);
    await http().get('/categories').expect(200);
    await http().get('/stores').expect(200);
    await http().post('/pos-registers').expect(201);
    await http().get('/pos-registers/sales').expect(403);
    await http().get('/users').expect(403);
    await http().get('/ingredients').expect(403);
    await http().delete('/products/p1').expect(403);
    await http().patch('/products/p1').send({ price: 1 }).expect(403);
    await http().patch('/products/p1').send({ isAvailable: false, price: 1 }).expect(403);
    await http().patch('/stores/other').send({ isOpen: true }).expect(403);
    await http().patch('/stores/b1').send({ name: 'x' }).expect(403);
  });

  it('POST /auth/login rejects a wrong password, then limits guessing', async () => {
    const guess = () => anonymous().post('/auth/login').send({ username: 'admin', password: 'wrong' });
    for (let i = 0; i < 10; i++) await guess().expect(401);
    await guess().expect(429);
    expect(prisma.session.create).not.toHaveBeenCalled();
  });

  it('POST /users needs a long enough password and a branch for a branch account', async () => {
    const account = { name: 'หน้าร้าน', username: 'shop', password: 'long-enough', role: 'BRANCH' };
    await http().post('/users').send({ ...account, password: 'short' }).expect(400);
    await http().post('/users').send(account).expect(400);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('PATCH /users/:id cannot disable the account in use', () => {
    return http().patch('/users/u1').send({ isActive: false }).expect(400);
  });

  it('keeps, clears and validates an ingredient minimum', async () => {
    const current = { id: 'i1', name: 'ไข่', unit: 'ฟอง', unitCost: 4, stockQty: 10, minQty: 5, isActive: true };
    prisma.ingredient.findUnique.mockResolvedValue(current);
    const saved = () => prisma.ingredient.update.mock.calls.at(-1)?.[0].data.minQty;

    await http().patch('/ingredients/i1').send({ unitCost: 5 }).expect(200);
    expect(saved()).toBe(5);
    await http().patch('/ingredients/i1').send({ minQty: null }).expect(200);
    expect(saved()).toBeNull();
    await http().patch('/ingredients/i1').send({ minQty: 0 }).expect(200);
    expect(saved()).toBe(0);
    await http().patch('/ingredients/i1').send({ minQty: -1 }).expect(400);
    await http().post('/ingredients').send({ name: 'x', minQty: 'a' }).expect(400);
  });

  it('records what a sale cost when it arrives, and never recalculates it', async () => {
    const regId = '11111111-1111-4111-8111-111111111111';
    let saved: unknown[] = [];
    prisma.posRegister.findUnique.mockImplementation(async () => ({ id: regId, sales: saved }));
    prisma.posRegister.update.mockImplementation(async ({ data }) => (saved = data.sales));
    prisma.ingredient.update.mockResolvedValue({});
    const priced = (unitCost: number) =>
      prisma.product.findMany.mockResolvedValue([
        { id: 'p1', name: 'บะหมี่', recipeItems: [{ ingredientId: 'i1', quantity: 100, ingredient: { stockQty: 1000, unitCost } }] },
      ]);
    const sale = (id: string) => ({
      id, time: 1, total: 60, discount: 0, method: 'เงินสด', itemCosts: [999],
      items: [{ name: 'บะหมี่', remoteId: 'p1', price: 60, qty: 1 }],
    });
    const upload = (sales: unknown[]) =>
      http().put('/pos-registers').set('x-register-id', regId).send({ book: { table: '', bills: {} }, sales }).expect(204);
    const costs = () => saved.map((s) => (s as { itemCosts?: unknown }).itemCosts);

    saved = [{ ...sale('#old'), itemCosts: undefined }];
    priced(0.1);
    await upload([sale('#new'), sale('#old')]);
    expect(costs()).toEqual([[10], undefined]);

    priced(5);
    await upload([sale('#new'), sale('#old')]);
    expect(costs()).toEqual([[10], undefined]);

    prisma.posRegister.findMany.mockResolvedValue([{ id: regId, sales: saved, book: null, updatedAt: new Date() }]);
    const { body } = await http().get('/pos-registers/sales').expect(200);
    expect(body.sales.map((s: { lines: { cost: number | null }[] }) => s.lines[0].cost)).toEqual([10, null]);
  });

  it('sends only what needs cooking to the kitchen, once', async () => {
    signedInAs('BRANCH');
    prisma.product.findMany.mockResolvedValue([
      { id: 'noodle', category: { toKitchen: true } },
      { id: 'water', category: { toKitchen: false } },
    ]);
    const item = (remoteId: string) => ({ remoteId, name: remoteId, qty: 1 });
    const ticket = { id: 'ticket-0001', table: '3', items: [item('noodle'), item('water')] };

    await http().post('/kitchen-tickets').send(ticket).expect(204);
    const { create, update } = prisma.kitchenTicket.upsert.mock.calls[0][0];
    expect(create.items.map((i: { name: string }) => i.name)).toEqual(['noodle']);
    expect(create.branchId).toBe('b1');
    expect(update).toEqual({});

    await http().post('/kitchen-tickets').send({ ...ticket, items: [item('water')] }).expect(204);
    expect(prisma.kitchenTicket.upsert).toHaveBeenCalledTimes(1);
    await http().post('/kitchen-tickets').send({ ...ticket, items: [] }).expect(400);
  });

  it('lets the kitchen finish orders and nothing else', async () => {
    prisma.kitchenTicket.findUnique.mockResolvedValue({ id: 't1', branchId: 'b1' });
    signedInAs('KITCHEN');
    await http().get('/kitchen-tickets').expect(200);
    await http().get('/auth/session').expect(200);
    await http().patch('/kitchen-tickets/t1').send({ done: true }).expect(204);
    await http().patch('/kitchen-tickets/t1').send({ served: true }).expect(403);
    await http().post('/kitchen-tickets').send({}).expect(403);
    await http().get('/products').expect(403);
    await http().post('/pos-registers').expect(403);

    signedInAs('BRANCH');
    await http().patch('/kitchen-tickets/t1').send({ done: true }).expect(403);
    await http().patch('/kitchen-tickets/t1').send({ served: true }).expect(204);
    prisma.kitchenTicket.findUnique.mockResolvedValue({ id: 't2', branchId: 'other' });
    await http().patch('/kitchen-tickets/t2').send({ served: true }).expect(404);
  });
});
