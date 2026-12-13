const fs = require('fs');
const path = require('path');
const request = require('supertest');

const testDbPath = path.join(__dirname, 'test-events.sqlite');
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.DATABASE_PATH = testDbPath;

const app = require('../src/app');

function extractEvent(body) {
  return body && body.event ? body.event : body;
}

function extractEventsList(body) {
  return Array.isArray(body) ? body : body.events;
}

describe('Events API (/api/events)', () => {
  const uniqueSuffix = Date.now();
  let adminToken;
  let userToken;

  const futureDate1 = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const futureDate2 = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString();
  const futureDate3 = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString();
  const pastDate = '2020-01-15T18:00:00.000Z';

  const musicEvent = {
    event_code: `EVT-MUS-${uniqueSuffix}`,
    name: 'Midnight Jazz Festival',
    venue: 'Blue Note Arena',
    category: 'Music',
    date_time: futureDate1,
    ticket_price: 75.5,
    seats_available: 120,
  };

  const techEvent = {
    event_code: `EVT-TEC-${uniqueSuffix}`,
    name: 'Cloud Native Summit',
    venue: 'Grand Convention Hall',
    category: 'Conference',
    date_time: futureDate2,
    ticket_price: 250,
    seats_available: 300,
  };

  const sportsEvent = {
    event_code: `EVT-SPT-${uniqueSuffix}`,
    name: 'City Marathon Finals',
    venue: 'Olympic Stadium',
    category: 'Sports',
    date_time: futureDate3,
    ticket_price: 40,
    seats_available: 500,
  };

  const pastEvent = {
    event_code: `EVT-PST-${uniqueSuffix}`,
    name: 'Archive Jazz Night',
    venue: 'Blue Note Arena',
    category: 'Music',
    date_time: pastDate,
    ticket_price: 50,
    seats_available: 80,
  };

  let createdMusicEventId;
  let createdTechEventId;
  let createdSportsEventId;

  beforeAll(async () => {
    const adminCredentials = {
      name: 'Events Admin',
      email: `events-admin.${uniqueSuffix}@example.com`,
      password: 'AdminPassword123!',
      role: 'admin',
    };
    const userCredentials = {
      name: 'Events User',
      email: `events-user.${uniqueSuffix}@example.com`,
      password: 'UserPassword123!',
    };

    await request(app).post('/api/auth/register').send(adminCredentials);
    await request(app).post('/api/auth/register').send(userCredentials);

    const adminLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: adminCredentials.email, password: adminCredentials.password });
    adminToken = adminLoginRes.body.token;

    const userLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: userCredentials.email, password: userCredentials.password });
    userToken = userLoginRes.body.token;
  });

  afterAll(() => {
    try {
      if (fs.existsSync(testDbPath)) {
        fs.unlinkSync(testDbPath);
      }
    } catch (_) {
      // Ignore cleanup errors if DB handle is managed by app lifecycle
    }
  });

  describe('Authentication guards on protected routes', () => {
    it('rejects POST /api/events without a JWT token (401)', async () => {
      const res = await request(app).post('/api/events').send(musicEvent);
      expect(res.statusCode).toBe(401);
    });

    it('rejects POST /api/events with an invalid JWT token (401)', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', 'Bearer invalid.jwt.token')
        .send(musicEvent);
      expect(res.statusCode).toBe(401);
    });

    it('rejects PUT /api/events/:id without a JWT token (401)', async () => {
      const res = await request(app)
        .put('/api/events/1')
        .send({ name: 'Unauthorized Update' });
      expect(res.statusCode).toBe(401);
    });

    it('rejects DELETE /api/events/:id without a JWT token (401)', async () => {
      const res = await request(app).delete('/api/events/1');
      expect(res.statusCode).toBe(401);
    });
  });

  describe('POST /api/events', () => {
    it('rejects non-admin user from creating an event (403)', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(musicEvent);

      expect(res.statusCode).toBe(403);
    });

    it('allows admin user to create events with all required fields (201)', async () => {
      const res1 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(musicEvent);

      expect(res1.statusCode).toBe(201);
      const created1 = extractEvent(res1.body);
      expect(created1).toBeDefined();
      expect(created1.id).toBeDefined();
      expect(created1.event_code).toBe(musicEvent.event_code);
      expect(created1.name).toBe(musicEvent.name);
      expect(created1.venue).toBe(musicEvent.venue);
      expect(created1.category).toBe(musicEvent.category);
      expect(created1.ticket_price).toBe(musicEvent.ticket_price);
      expect(created1.seats_available).toBe(musicEvent.seats_available);
      createdMusicEventId = created1.id;

      const res2 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(techEvent);
      expect(res2.statusCode).toBe(201);
      createdTechEventId = extractEvent(res2.body).id;

      const res3 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sportsEvent);
      expect(res3.statusCode).toBe(201);
      createdSportsEventId = extractEvent(res3.body).id;

      const resPast = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(pastEvent);
      expect(resPast.statusCode).toBe(201);
    });

    it('rejects creating an event with a duplicate event_code (400 or 409)', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...musicEvent,
          name: 'Duplicate Code Concert',
        });

      expect([400, 409]).toContain(res.statusCode);
      expect(res.body.error || res.body.message).toBeTruthy();
    });
  });

  describe('GET /api/events', () => {
    it('returns all upcoming events and excludes past events', async () => {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(200);
      const events = extractEventsList(res.body);
      expect(Array.isArray(events)).toBe(true);

      const codes = events.map((e) => e.event_code);
      expect(codes).toContain(musicEvent.event_code);
      expect(codes).toContain(techEvent.event_code);
      expect(codes).toContain(sportsEvent.event_code);
      expect(codes).not.toContain(pastEvent.event_code);
    });
  });

  describe('GET /api/events/search', () => {
    it('filters upcoming events by name and excludes past matching events', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ name: 'Jazz' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(200);
      const events = extractEventsList(res.body);
      expect(Array.isArray(events)).toBe(true);

      const codes = events.map((e) => e.event_code);
      expect(codes).toContain(musicEvent.event_code);
      expect(codes).not.toContain(pastEvent.event_code);
      expect(codes).not.toContain(techEvent.event_code);
    });

    it('filters upcoming events by venue', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ venue: 'Grand Convention' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(200);
      const events = extractEventsList(res.body);
      expect(events.map((e) => e.event_code)).toEqual([techEvent.event_code]);
    });

    it('filters upcoming events by category', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ category: 'Sports' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(200);
      const events = extractEventsList(res.body);
      expect(events.map((e) => e.event_code)).toEqual([sportsEvent.event_code]);
    });

    it('filters upcoming events by date range (startDate and endDate)', async () => {
      const rangeStart = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      const rangeEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

      const res = await request(app)
        .get('/api/events/search')
        .query({ startDate: rangeStart, endDate: rangeEnd })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(200);
      const events = extractEventsList(res.body);
      const codes = events.map((e) => e.event_code);
      expect(codes).toContain(techEvent.event_code);
      expect(codes).not.toContain(musicEvent.event_code);
      expect(codes).not.toContain(sportsEvent.event_code);
    });

    it('filters upcoming events by price range (minPrice and maxPrice)', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ minPrice: 50, maxPrice: 100 })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(200);
      const events = extractEventsList(res.body);
      const codes = events.map((e) => e.event_code);
      expect(codes).toContain(musicEvent.event_code);
      expect(codes).not.toContain(techEvent.event_code);
      expect(codes).not.toContain(sportsEvent.event_code);
      expect(codes).not.toContain(pastEvent.event_code);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('rejects non-admin user from updating an event (403)', async () => {
      const res = await request(app)
        .put(`/api/events/${createdMusicEventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ ticket_price: 99 });

      expect(res.statusCode).toBe(403);
    });

    it('allows admin user to update event details (200)', async () => {
      const res = await request(app)
        .put(`/api/events/${createdMusicEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Midnight Jazz Festival Deluxe',
          ticket_price: 89.99,
          seats_available: 150,
        });

      expect(res.statusCode).toBe(200);
      const updated = extractEvent(res.body);
      expect(updated.name).toBe('Midnight Jazz Festival Deluxe');
      expect(updated.ticket_price).toBe(89.99);
      expect(updated.seats_available).toBe(150);
    });

    it('rejects updating event_code to an already existing event_code (400 or 409)', async () => {
      const res = await request(app)
        .put(`/api/events/${createdMusicEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: techEvent.event_code,
        });

      expect([400, 409]).toContain(res.statusCode);
      expect(res.body.error || res.body.message).toBeTruthy();
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('rejects non-admin user from deleting an event (403)', async () => {
      const res = await request(app)
        .delete(`/api/events/${createdSportsEventId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(403);
    });

    it('allows admin user to delete an event (200 or 204)', async () => {
      const res = await request(app)
        .delete(`/api/events/${createdSportsEventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect([200, 204]).toContain(res.statusCode);

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.statusCode).toBe(200);
      const events = extractEventsList(listRes.body);
      expect(events.map((e) => e.event_code)).not.toContain(sportsEvent.event_code);
    });
  });
});
