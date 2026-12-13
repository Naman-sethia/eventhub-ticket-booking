const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const request = require('supertest');

const testDbPath = path.join(__dirname, 'test-auth.sqlite');
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.DATABASE_PATH = testDbPath;

const app = require('../src/app');

function extractUser(body) {
  return body && body.user ? body.user : body;
}

describe('Authentication API (/api/auth)', () => {
  const uniqueSuffix = Date.now();
  const regularUser = {
    name: 'Alice Booker',
    email: `alice.${uniqueSuffix}@example.com`,
    password: 'StrongPassword123!',
  };
  const adminUser = {
    name: 'Admin User',
    email: `admin.${uniqueSuffix}@example.com`,
    password: 'AdminPassword123!',
    role: 'admin',
  };

  afterAll(() => {
    try {
      if (fs.existsSync(testDbPath)) {
        fs.unlinkSync(testDbPath);
      }
    } catch (_) {
      // Ignore cleanup errors if DB handle is managed by app lifecycle
    }
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user with default role "user" and does not return plain password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send(regularUser);

      expect(res.statusCode).toBe(201);

      const user = extractUser(res.body);
      expect(user).toBeDefined();
      expect(user.id).toBeDefined();
      expect(user.name).toBe(regularUser.name);
      expect(user.email).toBe(regularUser.email);
      expect(user.role).toBe('user');
      expect(user.password).toBeUndefined();
      expect(user.password_hash).toBeUndefined();
      expect(res.body.password).toBeUndefined();
    });

    it('registers an admin user when role "admin" is provided', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send(adminUser);

      expect(res.statusCode).toBe(201);

      const user = extractUser(res.body);
      expect(user).toBeDefined();
      expect(user.id).toBeDefined();
      expect(user.name).toBe(adminUser.name);
      expect(user.email).toBe(adminUser.email);
      expect(user.role).toBe('admin');
      expect(user.password).toBeUndefined();
      expect(user.password_hash).toBeUndefined();
    });

    it('rejects duplicate email registration with 400 or 409', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Duplicate Alice',
          email: regularUser.email,
          password: 'AnotherPassword123!',
        });

      expect([400, 409]).toContain(res.statusCode);
      expect(res.body.error || res.body.message).toBeTruthy();
    });

    it('rejects registration with missing required fields (400)', async () => {
      const missingEmailRes = await request(app)
        .post('/api/auth/register')
        .send({ name: 'No Email', password: 'Password123!' });
      expect(missingEmailRes.statusCode).toBe(400);

      const missingPasswordRes = await request(app)
        .post('/api/auth/register')
        .send({ name: 'No Password', email: `nopass.${uniqueSuffix}@example.com` });
      expect(missingPasswordRes.statusCode).toBe(400);

      const missingNameRes = await request(app)
        .post('/api/auth/register')
        .send({ email: `noname.${uniqueSuffix}@example.com`, password: 'Password123!' });
      expect(missingNameRes.statusCode).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns a valid JWT token and user details on valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: regularUser.email,
          password: regularUser.password,
        });

      expect(res.statusCode).toBe(200);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.token.split('.')).toHaveLength(3);

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded).toBeDefined();
      expect(decoded.role).toBe('user');

      const user = res.body.user || res.body;
      expect(user.id).toBeDefined();
      expect(user.name).toBe(regularUser.name);
      expect(user.email).toBe(regularUser.email);
      expect(user.role).toBe('user');
      expect(user.password).toBeUndefined();
      expect(user.password_hash).toBeUndefined();
    });

    it('rejects invalid password with 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: regularUser.email,
          password: 'WrongPassword!',
        });

      expect(res.statusCode).toBe(401);
      expect(res.body.token).toBeUndefined();
    });

    it('rejects non-existent user email with 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: `unknown.${uniqueSuffix}@example.com`,
          password: 'SomePassword123!',
        });

      expect(res.statusCode).toBe(401);
      expect(res.body.token).toBeUndefined();
    });
  });
});
