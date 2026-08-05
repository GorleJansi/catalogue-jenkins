process.env.NODE_ENV = 'test';

const request = require('supertest');
const { app, setMongoConnected, setCollection } = require('./server');

function createMockCollection() {
  return {
    find: jest.fn((query = {}) => {
      const products = query.categories
        ? [{ sku: '123', name: 'Mock Product', categories: query.categories }]
        : [{ sku: '123', name: 'Mock Product', categories: 'cat1' }];

      return {
        sort: () => ({
          toArray: () => Promise.resolve(products)
        }),
        toArray: () => Promise.resolve(products)
      };
    }),
    findOne: jest.fn(() => Promise.resolve({ sku: '123', name: 'Mock Product' })),
    distinct: jest.fn(() => Promise.resolve(['cat1', 'cat2']))
  };
}

describe('Catalogue API Endpoints', () => {
  beforeEach(() => {
    setCollection(createMockCollection());
  });

  afterEach(() => {
    setMongoConnected(false);
    delete process.env.GO_SLOW;
  });

  test('GET /health returns app and mongo status', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('app', 'OK');
    expect(res.body).toHaveProperty('mongo');
  });

  test('GET /products returns product list', async () => {
    const res = await request(app).get('/products');
    expect(res.statusCode).toBe(200);
    expect(res.body[0].sku).toBe('123');
  });

  test('GET /product/:sku returns product', async () => {
    const res = await request(app).get('/product/123');
    expect(res.statusCode).toBe(200);
    expect(res.body.name).toBe('Mock Product');
  });

  test('GET /products/:cat returns products in category', async () => {
    const res = await request(app).get('/products/cat1');
    expect(res.statusCode).toBe(200);
    expect(res.body[0].categories).toBe('cat1');
  });

  test('GET /categories returns categories', async () => {
    const res = await request(app).get('/categories');
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('cat1');
  });

  test('GET /search/:text returns hits', async () => {
    const res = await request(app).get('/search/test');
    expect(res.statusCode).toBe(200);
    expect(res.body[0].name).toBe('Mock Product');
  });

  test('GET /products returns 500 when DB not connected', async () => {
    setMongoConnected(false);
    const res = await request(app).get('/products');
    expect(res.statusCode).toBe(500);
  });

  test('GET /product/:sku respects GO_SLOW delay', async () => {
    process.env.GO_SLOW = 10;
    const res = await request(app).get('/product/123');
    expect(res.statusCode).toBe(200);
  });
});
