const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDb } = require('../db/database');
const { getJwtSecret } = require('../middleware/auth');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 10;
const ALLOWED_ROLES = new Set(['user', 'admin']);

function toSafeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
  };
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

async function register({ name, email, password, role }) {
  if (!isNonEmptyString(name) || !isNonEmptyString(email) || !isNonEmptyString(password)) {
    throw new AppError(400, 'Name, email, and password are required');
  }

  const normalizedRole = role === undefined ? 'user' : String(role).trim().toLowerCase();
  if (!ALLOWED_ROLES.has(normalizedRole)) {
    throw new AppError(400, 'Role must be either "user" or "admin"');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const db = getDb();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    throw new AppError(409, 'Email is already registered');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const result = db
    .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(name.trim(), normalizedEmail, passwordHash, normalizedRole);

  const created = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(result.lastInsertRowid);
  return toSafeUser(created);
}

async function login({ email, password }) {
  if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
    throw new AppError(400, 'Email and password are required');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);

  if (!user) {
    throw new AppError(401, 'Invalid email or password');
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    throw new AppError(401, 'Invalid email or password');
  }

  const safeUser = toSafeUser(user);
  const token = jwt.sign(safeUser, getJwtSecret(), { expiresIn: '24h' });

  return { token, user: safeUser };
}

module.exports = {
  register,
  login,
};
