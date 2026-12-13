const fs = require('fs');
const path = require('path');
const request = require('supertest');

const testDbPath = path.join(__dirname, 'test-bookings.sqlite');
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.DB_PATH = testDbPath;
process.env.DATABASE_PATH = testDbPath;

const app = require('../src/app');
const { closeDb } = require('../src/db/database');

function extractBooking(body) {
  return body && body.booking ? body.booking : body;
}

function extractBookingsList(body) {
  return Array.isArray(body) ? body : body.bookings;
}

function extractEvent(body) {
  return body && body.event ? body.event : body;
}

function extractEventsList(body) {
  return Array.isArray(body) ? body : body.events;
}

describe('Bookings & Seat Management API', () => {
  const uniqueSuffix = Date.now();
  let adminToken;
  let userOneToken;
  let userOneId;
  let userTwoToken;
  let userTwoId;

  const upcomingDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
  const pastDate = '2020-05-01T18:00:00.000Z';

  let upcomingEventId;
  let pastEventId;
  let soonToPassEventId;
  let userOneBookingId;
  let userTwoBookingId;
  let pastTransitionBookingId;

  const upcomingEventPayload = {
    event_code: `EVT-BKG-${uniqueSuffix}`,
    name: 'Symphony Under Stars',
    venue: 'Grand Amphitheater',
    category: 'Music',
    date_time: upcomingDate,
    ticket_price: 50,
    seats_available: 10,
  };

  const pastEventPayload = {
    event_code: `EVT-BKG-PST-${uniqueSuffix}`,
    name: 'Retro Concert',
    venue: 'Old Hall',
    category: 'Music',
    date_time: pastDate,
    ticket_price: 30,
    seats_available: 20,
  };

  const soonToPassEventPayload = {
    event_code: `EVT-BKG-TRN-${uniqueSuffix}`,
    name: 'Closing Gala',
    venue: 'City Pavilion',
    category: 'Theater',
    date_time: upcomingDate,
    ticket_price: 75,
    seats_available: 15,
  };

  beforeAll(async () => {
    const adminCreds = {
      name: 'Booking Admin',
      email: `bkg-admin.${uniqueSuffix}@example.com`,
      password: 'AdminPassword123!',
      role: 'admin',
    };
    const userOneCreds = {
      name: 'Booker One',
      email: `bkg-user1.${uniqueSuffix}@example.com`,
      password: 'UserPassword123!',
    };
    const userTwoCreds = {
      name: 'Booker Two',
      email: `bkg-user2.${uniqueSuffix}@example.com`,
      password: 'UserPassword123!',
    };

    await request(app).post('/api/auth/register').send(adminCreds);
    await request(app).post('/api/auth/register').send(userOneCreds);
    await request(app).post('/api/auth/register').send(userTwoCreds);

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: adminCreds.email, password: adminCreds.password });
    adminToken = adminLogin.body.token;

    const userOneLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: userOneCreds.email, password: userOneCreds.password });
    userOneToken = userOneLogin.body.token;
    userOneId = userOneLogin.body.user.id;

    const userTwoLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: userTwoCreds.email, password: userTwoCreds.password });
    userTwoToken = userTwoLogin.body.token;
    userTwoId = userTwoLogin.body.user.id;

    const upcomingRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(upcomingEventPayload);
    upcomingEventId = extractEvent(upcomingRes.body).id;

    const pastRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(pastEventPayload);
    pastEventId = extractEvent(pastRes.body).id;

    const soonToPassRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(soonToPassEventPayload);
    soonToPassEventId = extractEvent(soonToPassRes.body).id;
  });

  afterAll(() => {
    closeDb();
    try {
      for (const suffix of ['', '-wal', '-shm']) {
        const target = `${testDbPath}${suffix}`;
        if (fs.existsSync(target)) {
          fs.unlinkSync(target);
        }
      }
    } catch (_) {
      // Ignore cleanup errors
    }
  });

  async function fetchEventById(eventId) {
    const res = await request(app).get('/api/events');
    const events = extractEventsList(res.body);
    return events.find((ev) => ev.id === eventId);
  }

  describe('POST /api/events/:id/book', () => {
    it('rejects unauthenticated booking requests with 401', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .send({ tickets: 2 });

      expect(res.statusCode).toBe(401);
    });

    it('books tickets for an upcoming event, returns 201 with booking record, and decrements seats_available', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      expect(res.statusCode).toBe(201);
      const booking = extractBooking(res.body);
      expect(booking).toBeDefined();
      expect(booking.id).toBeDefined();
      expect(booking.user_id).toBe(userOneId);
      expect(booking.event_id).toBe(upcomingEventId);
      expect(booking.tickets).toBe(2);
      expect(booking.total_price).toBe(upcomingEventPayload.ticket_price * 2);
      expect(booking.booked_at).toBeTruthy();
      expect(booking.status).toBe('confirmed');
      userOneBookingId = booking.id;

      const updatedEvent = await fetchEventById(upcomingEventId);
      expect(updatedEvent.seats_available).toBe(8);
    });

    it('rejects invalid ticket counts (0, -1, 1.5, missing, exceeding seats_available) with 400 and leaves seats unchanged', async () => {
      const invalidPayloads = [
        { tickets: 0 },
        { tickets: -1 },
        { tickets: 1.5 },
        {},
        { tickets: 99 },
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app)
          .post(`/api/events/${upcomingEventId}/book`)
          .set('Authorization', `Bearer ${userOneToken}`)
          .send(payload);

        expect(res.statusCode).toBe(400);
        expect(res.body.error || res.body.message).toBeTruthy();
      }

      const eventAfter = await fetchEventById(upcomingEventId);
      expect(eventAfter.seats_available).toBe(8);
    });

    it('rejects booking an event whose date_time has already passed with 400', async () => {
      const res = await request(app)
        .post(`/api/events/${pastEventId}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });

      expect(res.statusCode).toBe(400);
      expect(res.body.error || res.body.message).toBeTruthy();
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('rejects unauthenticated requests (401) and non-admin users (403)', async () => {
      const unauthRes = await request(app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .send({ seats: 50 });
      expect(unauthRes.statusCode).toBe(401);

      const nonAdminRes = await request(app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ seats: 50 });
      expect(nonAdminRes.statusCode).toBe(403);
    });

    it('rejects invalid seat counts (<= 0, non-integer, missing) with 400', async () => {
      for (const payload of [{ seats: 0 }, { seats: -10 }, { seats: 4.5 }, {}]) {
        const res = await request(app)
          .post(`/api/events/${upcomingEventId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(payload);

        expect(res.statusCode).toBe(400);
      }
    });

    it('allows Admin to add seats and increases seats_available by 50', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(res.statusCode).toBe(200);
      const updatedEvent = extractEvent(res.body);
      expect(updatedEvent.seats_available).toBe(58);

      const persistedEvent = await fetchEventById(upcomingEventId);
      expect(persistedEvent.seats_available).toBe(58);
    });
  });

  describe('GET /api/bookings/me', () => {
    beforeAll(async () => {
      const userTwoBookRes = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ tickets: 3 });

      if (userTwoBookRes.statusCode === 201) {
        userTwoBookingId = extractBooking(userTwoBookRes.body).id;
      }
    });

    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/bookings/me');
      expect(res.statusCode).toBe(401);
    });

    it('returns only the logged-in user bookings with event details', async () => {
      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.statusCode).toBe(200);
      const bookings = extractBookingsList(res.body);
      expect(Array.isArray(bookings)).toBe(true);
      expect(bookings.length).toBeGreaterThanOrEqual(1);

      expect(bookings.every((b) => b.user_id === userOneId)).toBe(true);
      if (userTwoBookingId) {
        expect(bookings.some((b) => b.id === userTwoBookingId)).toBe(false);
      }

      const target = bookings.find((b) => b.id === userOneBookingId);
      expect(target).toBeDefined();
      expect(target.tickets).toBe(2);
      expect(target.status).toBe('confirmed');

      const eventName = target.event_name || target.name || (target.event && target.event.name);
      const eventVenue = target.venue || (target.event && target.event.venue);
      const eventDate = target.date_time || (target.event && target.event.date_time);
      const eventCode = target.event_code || (target.event && target.event.event_code);

      expect(eventName).toBe(upcomingEventPayload.name);
      expect(eventVenue).toBe(upcomingEventPayload.venue);
      expect(eventDate).toBe(upcomingEventPayload.date_time);
      expect(eventCode).toBe(upcomingEventPayload.event_code);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app).post(`/api/bookings/${userOneBookingId}/cancel`);
      expect(res.statusCode).toBe(401);
    });

    it('rejects cancellation by a different user with 403', async () => {
      const res = await request(app)
        .post(`/api/bookings/${userOneBookingId}/cancel`)
        .set('Authorization', `Bearer ${userTwoToken}`);

      expect(res.statusCode).toBe(403);
    });

    it('allows the booking owner to cancel before the event starts and restores seats_available', async () => {
      const beforeEvent = await fetchEventById(upcomingEventId);
      const seatsBeforeCancel = beforeEvent.seats_available;

      const res = await request(app)
        .post(`/api/bookings/${userOneBookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.statusCode).toBe(200);
      const cancelled = extractBooking(res.body);
      expect(cancelled.id).toBe(userOneBookingId);
      expect(cancelled.status).toBe('cancelled');

      const afterEvent = await fetchEventById(upcomingEventId);
      expect(afterEvent.seats_available).toBe(seatsBeforeCancel + 2);
    });

    it('rejects cancelling an already cancelled booking (double cancellation) with 400', async () => {
      const res = await request(app)
        .post(`/api/bookings/${userOneBookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.error || res.body.message).toBeTruthy();
    });

    it('rejects cancelling a booking after the event date_time has passed with 400', async () => {
      const bookRes = await request(app)
        .post(`/api/events/${soonToPassEventId}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });
      expect(bookRes.statusCode).toBe(201);
      pastTransitionBookingId = extractBooking(bookRes.body).id;

      // Move the event date_time into the past so cancellation occurs after event start
      const movePastRes = await request(app)
        .put(`/api/events/${soonToPassEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ date_time: pastDate });
      expect(movePastRes.statusCode).toBe(200);

      const cancelRes = await request(app)
        .post(`/api/bookings/${pastTransitionBookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(cancelRes.statusCode).toBe(400);
      expect(cancelRes.body.error || cancelRes.body.message).toBeTruthy();
    });
  });
});
