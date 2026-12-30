import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { execSync } from 'node:child_process';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { AuthService } from './../src/auth/auth.service.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

// What the faked e2e tests cannot show: real transactions, locks and sign-in.
// Every table in this database is emptied, so its name must end in _test.
const url =
  process.env.TEST_DATABASE_URL ??
  'postgresql://pos_user:pos_password@localhost:5433/pos_e2e_test?schema=public';
if (!new URL(url).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL must name a database ending in _test');
}
process.env.DATABASE_URL = url;
process.env.ADMIN_USERNAME = 'qa-admin';
process.env.ADMIN_PASSWORD = 'qa-only-password';

describe('POS API on a real database', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: string;
  let seq = 0;

  const anonymous = () => request(app.getHttpServer());
  const as = (token: string) =>
    request.agent(app.getHttpServer()).set('Authorization', `Bearer ${token}`);
  const login = (username: string, password: string) =>
    anonymous().post('/auth/login').send({ username, password, client: 'pos' });

  beforeAll(async () => {
    // Creates the database the first time.
    execSync('npx prisma db push --skip-generate', { env: process.env, stdio: 'pipe' });

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.listen(0);
    prisma = app.get(PrismaService);

    const tables = await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
    await prisma.$executeRawUnsafe(
      `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} CASCADE`,
    );
    await app.get(AuthService).ensureAdmin();
    admin = (await login('qa-admin', 'qa-only-password').expect(200)).body.token;
  });

  afterAll(async () => {
    await app?.close();
  });

  /** A menu that uses one unit of its own new ingredient. */
  async function menu() {
    const name = `menu-${++seq}`;
    const ingredients = await as(admin).post('/ingredients').send({ name, stockQty: 100 }).expect(201);
    const ingredientId = ingredients.body.find((i: { name: string }) => i.name === name).id;
    const products = await as(admin).post('/products').send({ name, sku: name, price: 10 }).expect(201);
    const productId = products.body.find((p: { name: string }) => p.name === name).id;
    await as(admin)
      .put(`/recipes/${productId}`)
      .send({ items: [{ ingredientId, quantity: 1 }] })
      .expect(200);

    return {
      ingredientId,
      productId,
      stock: async () =>
        (await prisma.ingredient.findUniqueOrThrow({ where: { id: ingredientId } })).stockQty,
      sale: (id: string, qty: number, extra: object = {}) => ({
        id: `${name}-${id}`,
        time: Date.now(),
        total: 10,
        items: [{ remoteId: productId, name, qty }],
        ...extra,
      }),
    };
  }

  const register = async () => (await as(admin).post('/pos-registers').expect(201)).body.id;
  const upload = (registerId: string, sales: object[]) =>
    as(admin)
      .put('/pos-registers')
      .set('x-register-id', registerId)
      .send({ book: { table: '', bills: {} }, sales })
      .expect(204);

  describe('stock', () => {
    // A race does not show every time, so each of these runs several rounds.
    it('counts every sale when tablets upload at once', async () => {
      for (let round = 0; round < 10; round++) {
        const m = await menu();
        const tills = await Promise.all(Array.from({ length: 4 }, register));
        await Promise.all(tills.map((till, i) => upload(till, [m.sale(`t${i}`, 5)])));
        expect(await m.stock()).toBe(80);
      }
    });

    it('takes stock once when the same upload arrives twice at once', async () => {
      for (let round = 0; round < 10; round++) {
        const m = await menu();
        const r = await register();
        await Promise.all([upload(r, [m.sale('a', 10)]), upload(r, [m.sale('a', 10)])]);
        expect(await m.stock()).toBe(90);
      }
    });

    it('puts stock back when a sale is voided', async () => {
      const m = await menu();
      const r = await register();
      await upload(r, [m.sale('a', 10)]);
      await upload(r, [m.sale('a', 10, { voided: { time: 1, reason: 'test', by: 'qa' } })]);
      expect(await m.stock()).toBe(100);
    });

    it('takes stock once for a split bill, even after one share is voided', async () => {
      const m = await menu();
      const r = await register();
      const share = (id: string, part: string) =>
        m.sale(id, 5, { billId: `bill-${id[0]}`, share: part });
      const first = share('s1', '1/2');
      await upload(r, [first]);
      const voided = { ...first, voided: { time: 1, reason: 'test', by: 'qa' } };
      await upload(r, [share('s2', '2/2'), voided]);
      expect(await m.stock()).toBe(95);
    });

    it('receives a delivery all or nothing', async () => {
      const m = await menu();
      const good = { ingredientId: m.ingredientId, quantity: 10, totalCost: 20 };
      await as(admin)
        .post('/ingredients/receive')
        .send({ items: [good, { ...good, ingredientId: 'missing' }] })
        .expect(404);
      expect(await m.stock()).toBe(100);
    });
  });

  describe('recipes and import', () => {
    it('keeps the recipe when the request is bad', async () => {
      const m = await menu();
      await as(admin).put(`/recipes/${m.productId}`).send({}).expect(400);
      await as(admin)
        .put(`/recipes/${m.productId}`)
        .send({ items: [{ ingredientId: 'missing', quantity: 1 }] })
        .expect(400);
      expect(await prisma.recipeItem.count({ where: { productId: m.productId } })).toBe(1);
    });

    it('creates a menu with a blank price as closed for sale', async () => {
      await as(admin).post('/products/import').send({ items: [{ name: 'no price', price: '' }] }).expect(201);
      const product = await prisma.product.findFirstOrThrow({ where: { name: 'no price' } });
      expect(product).toMatchObject({ price: 0, isAvailable: false });
    });
  });

  describe('sign-in and roles', () => {
    async function branchUser() {
      const n = ++seq;
      const mine = await prisma.branch.create({ data: { code: `B${n}`, name: `branch ${n}` } });
      const other = await prisma.branch.create({ data: { code: `O${n}`, name: `other ${n}` } });
      const account = await as(admin)
        .post('/users')
        .send({ name: `till ${n}`, username: `till-${n}`, password: 'till-password', role: 'BRANCH', branchId: mine.id })
        .expect(201);
      const token = (await login(`till-${n}`, 'till-password').expect(200)).body.token;
      return { token, id: account.body.id, mine: mine.id, other: other.id };
    }

    it('refuses requests without a session', async () => {
      for (const path of ['/products', '/ingredients', '/users', '/pos-registers/sales']) {
        await anonymous().get(path).expect(401);
      }
    });

    it('limits a branch account to the till', async () => {
      const { token, mine, other } = await branchUser();
      const m = await menu();
      await as(token).get('/products').expect(200);
      await as(token).get('/ingredients').expect(403);
      await as(token).get('/users').expect(403);
      await as(token).patch(`/products/${m.productId}`).send({ isAvailable: false }).expect(200);
      await as(token).patch(`/products/${m.productId}`).send({ price: 1 }).expect(403);
      await as(token).patch(`/stores/${mine}`).send({ isOpen: false }).expect(200);
      await as(token).patch(`/stores/${other}`).send({ isOpen: false }).expect(403);
    });

    it('signs a disabled account out', async () => {
      const { token, id } = await branchUser();
      await as(admin).patch(`/users/${id}`).send({ isActive: false }).expect(200);
      await as(token).get('/products').expect(401);
    });

    it('locks a name after ten wrong passwords', async () => {
      for (let i = 0; i < 10; i++) await login('guess', 'wrong-password').expect(401);
      await login('guess', 'wrong-password').expect(429);
    });
  });
});
