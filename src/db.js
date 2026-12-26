'use strict';
const path = require('node:path');
const crypto = require('node:crypto');
const { openDb } = require('../lib/db');
const { hashPassword } = require('../lib/auth');
const { today, addDays } = require('../lib/dates');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS room_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, summary TEXT NOT NULL, description TEXT NOT NULL,
  size_sqm INTEGER NOT NULL, bed TEXT NOT NULL, max_guests INTEGER NOT NULL, view TEXT NOT NULL,
  rate_cents INTEGER NOT NULL, units INTEGER NOT NULL, amenities TEXT NOT NULL, image TEXT NOT NULL, sort INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT NOT NULL UNIQUE,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  room_type_id INTEGER NOT NULL REFERENCES room_types(id),
  check_in TEXT NOT NULL, check_out TEXT NOT NULL,
  guests INTEGER NOT NULL, total_cents INTEGER NOT NULL, requests TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (check_out > check_in)
);
CREATE INDEX IF NOT EXISTS bookings_range ON bookings(room_type_id, check_in, check_out, status);
`;

const ROOMS = [
  ['dune', 'Dune Room', 'A calm double looking over the dunes to the sea.', 'Our most-booked room: pale oak, linen and a deep window seat for watching the tide. The sea is a two-minute walk through the marram grass.', 20, 'King', 2, 'Sea and dunes', 19500, 4, 'Window seat\nRain shower\nRoberts radio\nNespresso and loose-leaf tea', 'room-dune.jpg'],
  ['harbour', 'Harbour Room', 'Navy and white, with a view of the fishing boats.', 'On the harbour side of the house, where you can watch the boats come in with your morning coffee. Painted in deep blue, with a brass reading lamp and a bath big enough for two.', 24, 'King', 2, 'Harbour', 22500, 3, 'Freestanding bath\nRain shower\nBluetooth speaker\nMinibar of local produce', 'room-harbour.jpg'],
  ['marsh', 'Marsh Snug', 'Small, cosy and good value, facing the saltmarsh.', 'A snug room under the eaves for solo travellers or couples who plan to spend their days outside. Birdwatchers love the early light over the marsh.', 15, 'Double', 2, 'Saltmarsh', 14500, 3, 'Rain shower\nBinoculars to borrow\nBlackout blinds', 'room-marsh.jpg'],
  ['loft', 'Sail Loft Suite', 'A top-floor suite with a bath under the skylight.', 'The old sail loft, with exposed beams, a separate sitting area, and a roll-top bath beneath a skylight for watching the stars.', 38, 'Super king', 3, 'Sea', 34500, 2, 'Roll-top bath\nSitting room with sofa bed\nRecord player and vinyl\nWelcome bottle of local fizz', 'room-loft.jpg'],
  ['lighthouse', 'Lighthouse Suite', 'Our largest suite, with a wood burner and wraparound views.', 'Dark, cocooning walls, a wood-burning stove and windows on three sides. The best seat in the house for winter storms.', 46, 'Super king', 4, 'Panoramic sea', 42500, 1, 'Wood-burning stove\nSea views on three sides\nSeparate twin room\nPrivate terrace', 'room-lighthouse.jpg'],
  ['garden', 'Garden Room', 'Ground floor, step-free, with its own patio.', 'A step-free room opening onto the kitchen garden, with a walk-in shower and space for a cot. Dogs are welcome here.', 26, 'King or twin', 3, 'Garden', 21000, 2, 'Private patio\nStep-free walk-in shower\nDog-friendly\nCot on request', 'room-garden.jpg'],
];

const ref = () => `SH-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

function seed(db) {
  const ins = db.prepare(`INSERT INTO room_types (slug, name, summary, description, size_sqm, bed, max_guests, view, rate_cents, units, amenities, image, sort)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  ROOMS.forEach((r, i) => ins.run(...r, i));
  const { lastInsertRowid: demo } = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run('Robin Ellis', 'demo@saltmarshhouse.test', hashPassword('saltdemo'));
  const insB = db.prepare('INSERT INTO bookings (ref, user_id, room_type_id, check_in, check_out, guests, total_cents, requests, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const t = today();
  insB.run(ref(), demo, 4, addDays(t, 20), addDays(t, 23), 2, 3 * 34500, 'Late arrival, around 9pm', 'confirmed');
  insB.run(ref(), demo, 1, addDays(t, -60), addDays(t, -58), 2, 2 * 19500, null, 'confirmed');
  // Other guests: the Lighthouse Suite is taken for the next week; weekends are busy.
  insB.run(ref(), null, 5, addDays(t, 1), addDays(t, 8), 4, 7 * 42500, null, 'confirmed');
  for (let d = 0; d < 90; d += 7) {
    for (const [room, n] of [[1, 3], [2, 2], [3, 1], [4, 1], [6, 1]]) {
      for (let k = 0; k < n; k++) insB.run(ref(), null, room, addDays(t, d + 5), addDays(t, d + 7), 2, 0, null, 'confirmed');
    }
  }
}

module.exports = () => openDb(process.env.DB_FILE || path.join(__dirname, '..', 'data', 'saltmarsh-house.db'), SCHEMA, seed);
module.exports.ref = ref;
