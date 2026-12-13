const { getDb } = require('../db/database');
const AppError = require('../utils/AppError');

const UPDATABLE_FIELDS = [
  'event_code',
  'name',
  'venue',
  'category',
  'date_time',
  'ticket_price',
  'seats_available',
];

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function parseIsoDate(value, fieldName) {
  if (!isNonEmptyString(value)) {
    throw new AppError(400, `${fieldName} must be a valid date string`);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(400, `${fieldName} is not a valid date`);
  }
  return parsed.toISOString();
}

function parseNonNegativeNumber(value, fieldName, requireInteger = false) {
  if (value === undefined || value === null || value === '') {
    throw new AppError(400, `${fieldName} is required`);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(400, `${fieldName} must be a non-negative number`);
  }
  if (requireInteger && !Number.isInteger(num)) {
    throw new AppError(400, `${fieldName} must be an integer`);
  }
  return num;
}

function createEvent(payload) {
  const { event_code, name, venue, category, date_time, ticket_price, seats_available } = payload || {};

  if (
    !isNonEmptyString(event_code) ||
    !isNonEmptyString(name) ||
    !isNonEmptyString(venue) ||
    !isNonEmptyString(category) ||
    !isNonEmptyString(date_time)
  ) {
    throw new AppError(
      400,
      'event_code, name, venue, category, date_time, ticket_price, and seats_available are required'
    );
  }

  const normalizedDateTime = parseIsoDate(date_time, 'date_time');
  const price = parseNonNegativeNumber(ticket_price, 'ticket_price');
  const seats = parseNonNegativeNumber(seats_available, 'seats_available', true);
  const trimmedCode = event_code.trim();

  const db = getDb();
  const existing = db.prepare('SELECT id FROM events WHERE event_code = ?').get(trimmedCode);
  if (existing) {
    throw new AppError(409, `Event with event_code "${trimmedCode}" already exists`);
  }

  const result = db
    .prepare(
      `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(trimmedCode, name.trim(), venue.trim(), category.trim(), normalizedDateTime, price, seats);

  return db.prepare('SELECT * FROM events WHERE id = ?').get(result.lastInsertRowid);
}

function getUpcomingEvents() {
  const db = getDb();
  const nowIso = new Date().toISOString();
  return db
    .prepare('SELECT * FROM events WHERE datetime(date_time) > datetime(?) ORDER BY datetime(date_time) ASC')
    .all(nowIso);
}

function searchUpcomingEvents(filters = {}) {
  const db = getDb();
  const nowIso = new Date().toISOString();

  const conditions = ['datetime(date_time) > datetime(?)'];
  const params = [nowIso];

  if (isNonEmptyString(filters.name)) {
    conditions.push('LOWER(name) LIKE LOWER(?)');
    params.push(`%${filters.name.trim()}%`);
  }

  if (isNonEmptyString(filters.venue)) {
    conditions.push('LOWER(venue) LIKE LOWER(?)');
    params.push(`%${filters.venue.trim()}%`);
  }

  if (isNonEmptyString(filters.category)) {
    conditions.push('LOWER(category) = LOWER(?)');
    params.push(filters.category.trim());
  }

  if (isNonEmptyString(filters.startDate)) {
    conditions.push('datetime(date_time) >= datetime(?)');
    params.push(parseIsoDate(filters.startDate, 'startDate'));
  }

  if (isNonEmptyString(filters.endDate)) {
    conditions.push('datetime(date_time) <= datetime(?)');
    params.push(parseIsoDate(filters.endDate, 'endDate'));
  }

  if (filters.minPrice !== undefined && filters.minPrice !== '') {
    conditions.push('ticket_price >= ?');
    params.push(parseNonNegativeNumber(filters.minPrice, 'minPrice'));
  }

  if (filters.maxPrice !== undefined && filters.maxPrice !== '') {
    conditions.push('ticket_price <= ?');
    params.push(parseNonNegativeNumber(filters.maxPrice, 'maxPrice'));
  }

  const sql = `SELECT * FROM events WHERE ${conditions.join(' AND ')} ORDER BY datetime(date_time) ASC`;
  return db.prepare(sql).all(...params);
}

function updateEvent(idParam, updates = {}) {
  const eventId = Number(idParam);
  if (!Number.isInteger(eventId) || eventId <= 0) {
    throw new AppError(400, 'Invalid event id');
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
  if (!existing) {
    throw new AppError(404, 'Event not found');
  }

  const sanitizedUpdates = {};
  for (const field of UPDATABLE_FIELDS) {
    if (updates[field] === undefined) continue;

    if (field === 'ticket_price') {
      sanitizedUpdates[field] = parseNonNegativeNumber(updates[field], 'ticket_price');
    } else if (field === 'seats_available') {
      sanitizedUpdates[field] = parseNonNegativeNumber(updates[field], 'seats_available', true);
    } else if (field === 'date_time') {
      sanitizedUpdates[field] = parseIsoDate(updates[field], 'date_time');
    } else {
      if (!isNonEmptyString(updates[field])) {
        throw new AppError(400, `${field} cannot be empty`);
      }
      sanitizedUpdates[field] = updates[field].trim();
    }
  }

  if (sanitizedUpdates.event_code && sanitizedUpdates.event_code !== existing.event_code) {
    const conflict = db
      .prepare('SELECT id FROM events WHERE event_code = ? AND id != ?')
      .get(sanitizedUpdates.event_code, eventId);
    if (conflict) {
      throw new AppError(409, `Event with event_code "${sanitizedUpdates.event_code}" already exists`);
    }
  }

  const keys = Object.keys(sanitizedUpdates);
  if (keys.length === 0) {
    return existing;
  }

  const setClause = keys.map((key) => `${key} = ?`).join(', ');
  const values = keys.map((key) => sanitizedUpdates[key]);
  db.prepare(`UPDATE events SET ${setClause} WHERE id = ?`).run(...values, eventId);

  return db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
}

function deleteEvent(idParam) {
  const eventId = Number(idParam);
  if (!Number.isInteger(eventId) || eventId <= 0) {
    throw new AppError(400, 'Invalid event id');
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM events WHERE id = ?').get(eventId);
  if (!existing) {
    throw new AppError(404, 'Event not found');
  }

  db.prepare('DELETE FROM events WHERE id = ?').run(eventId);
  return { message: 'Event deleted successfully' };
}

function addSeats(idParam, seatsInput) {
  const eventId = Number(idParam);
  if (!Number.isInteger(eventId) || eventId <= 0) {
    throw new AppError(400, 'Invalid event id');
  }

  if (
    seatsInput === undefined ||
    seatsInput === null ||
    seatsInput === '' ||
    typeof seatsInput === 'boolean' ||
    Array.isArray(seatsInput)
  ) {
    throw new AppError(400, 'seats must be a whole number >= 1');
  }

  const seatsToAdd = Number(seatsInput);
  if (!Number.isInteger(seatsToAdd) || seatsToAdd < 1) {
    throw new AppError(400, 'seats must be a whole number >= 1');
  }

  const db = getDb();
  const addSeatsTx = db.transaction(() => {
    const existing = db.prepare('SELECT id FROM events WHERE id = ?').get(eventId);
    if (!existing) {
      throw new AppError(404, 'Event not found');
    }

    db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(
      seatsToAdd,
      eventId
    );
    return db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
  });

  return addSeatsTx();
}

module.exports = {
  createEvent,
  getUpcomingEvents,
  searchUpcomingEvents,
  updateEvent,
  deleteEvent,
  addSeats,
};
