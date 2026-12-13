const { getDb } = require('../db/database');
const AppError = require('../utils/AppError');

function parsePositiveId(idParam, label) {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, `Invalid ${label}`);
  }
  return id;
}

function parsePositiveInteger(value, fieldName) {
  if (
    value === undefined ||
    value === null ||
    value === '' ||
    typeof value === 'boolean' ||
    Array.isArray(value)
  ) {
    throw new AppError(400, `${fieldName} must be a whole number >= 1`);
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    throw new AppError(400, `${fieldName} must be a whole number >= 1`);
  }
  return num;
}

function bookTickets(userId, eventIdParam, ticketsInput) {
  const eventId = parsePositiveId(eventIdParam, 'event id');
  const tickets = parsePositiveInteger(ticketsInput, 'tickets');

  const db = getDb();
  const bookTx = db.transaction(() => {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    if (!event) {
      throw new AppError(404, 'Event not found');
    }

    if (new Date(event.date_time).getTime() <= Date.now()) {
      throw new AppError(400, 'Cannot book tickets for a past event');
    }

    if (tickets > event.seats_available) {
      throw new AppError(400, 'Not enough seats available');
    }

    db.prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ?').run(
      tickets,
      eventId
    );

    const totalPrice = Number((event.ticket_price * tickets).toFixed(2));
    const bookedAt = new Date().toISOString();

    const result = db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
         VALUES (?, ?, ?, ?, ?, 'confirmed')`
      )
      .run(userId, eventId, tickets, totalPrice, bookedAt);

    return db.prepare('SELECT * FROM bookings WHERE id = ?').get(result.lastInsertRowid);
  });

  return bookTx();
}

function getUserBookings(userId) {
  const db = getDb();
  return db
    .prepare(
      `SELECT
         b.id,
         b.user_id,
         b.event_id,
         b.tickets,
         b.total_price,
         b.booked_at,
         b.status,
         e.event_code,
         e.name AS event_name,
         e.venue,
         e.category,
         e.date_time,
         e.ticket_price
       FROM bookings b
       JOIN events e ON b.event_id = e.id
       WHERE b.user_id = ?
       ORDER BY datetime(b.booked_at) DESC, b.id DESC`
    )
    .all(userId);
}

function cancelBooking(userId, bookingIdParam) {
  const bookingId = parsePositiveId(bookingIdParam, 'booking id');
  const db = getDb();

  const cancelTx = db.transaction(() => {
    const record = db
      .prepare(
        `SELECT b.*, e.date_time AS event_date_time
         FROM bookings b
         JOIN events e ON b.event_id = e.id
         WHERE b.id = ?`
      )
      .get(bookingId);

    if (!record) {
      throw new AppError(404, 'Booking not found');
    }

    if (record.user_id !== userId) {
      throw new AppError(403, 'You are not authorized to cancel this booking');
    }

    if (record.status === 'cancelled') {
      throw new AppError(400, 'Booking is already cancelled');
    }

    if (new Date(record.event_date_time).getTime() <= Date.now()) {
      throw new AppError(400, 'Cannot cancel a booking after the event has started');
    }

    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(bookingId);
    db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(
      record.tickets,
      record.event_id
    );

    return db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
  });

  return cancelTx();
}

module.exports = {
  bookTickets,
  getUserBookings,
  cancelBooking,
};
