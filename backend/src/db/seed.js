const bcrypt = require('bcryptjs');
const { getDb } = require('./database');

function futureIso(daysFromNow, hourUtc = 18) {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d.toISOString();
}

/**
 * Seeds a default Admin account and 4 sample upcoming events when running outside
 * test mode and the database currently has 0 users.
 */
function seedDatabase() {
  if (process.env.NODE_ENV === 'test') {
    return;
  }

  const db = getDb();
  const { count: userCount } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (userCount > 0) {
    return;
  }

  const seedTx = db.transaction(() => {
    const passwordHash = bcrypt.hashSync('Admin@123', 10);
    db.prepare(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
    ).run('EventHub Admin', 'admin@eventhub.com', passwordHash, 'admin');

    const { count: eventCount } = db.prepare('SELECT COUNT(*) AS count FROM events').get();
    if (eventCount === 0) {
      const insertEvent = db.prepare(
        `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );

      const sampleEvents = [
        [
          'EVT-2026-001',
          'Neon Nights Electronic Festival',
          'Skyline Amphitheater',
          'Music',
          futureIso(7, 20),
          79.0,
          180,
        ],
        [
          'EVT-2026-002',
          'Global Cloud & AI Summit',
          'Metro Convention Center',
          'Conference',
          futureIso(14, 9),
          199.0,
          250,
        ],
        [
          'EVT-2026-003',
          'Premier League City Derby',
          'National Olympic Stadium',
          'Sports',
          futureIso(21, 17),
          65.0,
          420,
        ],
        [
          'EVT-2026-004',
          'Symphony & Cinema Live Gala',
          'Royal Opera House',
          'Arts',
          futureIso(30, 19),
          110.0,
          95,
        ],
      ];

      for (const ev of sampleEvents) {
        insertEvent.run(...ev);
      }
    }
  });

  seedTx();
}

module.exports = {
  seedDatabase,
};
