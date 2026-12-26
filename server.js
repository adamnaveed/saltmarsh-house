'use strict';
const openDb = require('./src/db');
const views = require('./src/views');
const { createApp, mountAuth, mountContact, clean } = require('./lib/app');
const { requireUser } = require('./lib/auth');
const { today, addDays, isISODate, nights, weekday } = require('./lib/dates');

const db = openDb();
const app = createApp({ root: __dirname, db });
const MAX_NIGHTS = 14;
const WINDOW = 180;
const WEEKEND_UPLIFT = 1.2; // Friday and Saturday nights

const q = {
  rooms: db.prepare('SELECT * FROM room_types ORDER BY sort'),
  room: db.prepare('SELECT * FROM room_types WHERE slug = ?'),
  roomById: db.prepare('SELECT * FROM room_types WHERE id = ?'),
  overlapping: db.prepare(`SELECT COUNT(*) AS n FROM bookings WHERE room_type_id = ? AND status = 'confirmed' AND check_in < ? AND check_out > ?`),
  insert: db.prepare('INSERT INTO bookings (ref, user_id, room_type_id, check_in, check_out, guests, total_cents, requests) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
  mine: db.prepare(`SELECT b.*, r.name AS room_name, r.image, r.slug FROM bookings b JOIN room_types r ON r.id = b.room_type_id WHERE b.user_id = ? ORDER BY b.check_in`),
  byRef: db.prepare(`SELECT b.*, r.name AS room_name, r.image, r.slug FROM bookings b JOIN room_types r ON r.id = b.room_type_id WHERE b.ref = ? AND b.user_id = ?`),
  cancel: db.prepare(`UPDATE bookings SET status = 'cancelled' WHERE id = ? AND user_id = ?`),
};

// Nightly prices for a stay, with the weekend uplift.
function quote(room, checkIn, checkOut) {
  const list = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
    const wkd = [5, 6].includes(weekday(d));
    list.push({ date: d, weekend: wkd, cents: Math.round(room.rate_cents * (wkd ? WEEKEND_UPLIFT : 1)) });
  }
  return { nights: list, total: list.reduce((s, n) => s + n.cents, 0) };
}

// A room type is free if fewer than `units` bookings overlap the stay. A day-by-day check
// would be stricter, but overlap counting is exact when every booking holds one unit.
function unitsLeft(room, checkIn, checkOut) {
  let worst = room.units;
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
    const taken = q.overlapping.get(room.id, addDays(d, 1), d).n;
    worst = Math.min(worst, room.units - taken);
  }
  return worst;
}

function validateStay(ci, co, guests) {
  const errors = {};
  if (!isISODate(ci) || ci < today() || ci > addDays(today(), WINDOW)) errors.check_in = 'Choose a check-in date within the next six months.';
  if (!isISODate(co) || (isISODate(ci) && co <= ci)) errors.check_out = 'Check-out must be after check-in.';
  else if (isISODate(ci) && nights(ci, co) > MAX_NIGHTS) errors.check_out = `Online stays are up to ${MAX_NIGHTS} nights. Contact us for longer.`;
  if (!Number.isInteger(guests) || guests < 1 || guests > 4) errors.guests = 'Rooms sleep 1 to 4 guests.';
  return errors;
}

app.get('/', (req, res) => res.send(views.home(req.ctx({ rooms: q.rooms.all(), defaults: defaultStay() }))));
app.get('/rooms', (req, res) => res.send(views.rooms(req.ctx({ rooms: q.rooms.all() }))));
app.get('/rooms/:slug', (req, res, next) => {
  const room = q.room.get(String(req.params.slug));
  if (!room) return next();
  res.send(views.room(req.ctx({ room, others: q.rooms.all().filter((r) => r.id !== room.id).slice(0, 3), defaults: defaultStay() })));
});

function defaultStay() { const ci = addDays(today(), 14); return { check_in: ci, check_out: addDays(ci, 2), guests: 2 }; }

app.get('/stay', (req, res) => {
  const searched = 'check_in' in req.query;
  const values = searched ? { check_in: clean(req.query.check_in, 10), check_out: clean(req.query.check_out, 10), guests: Number(req.query.guests) || 2, room: clean(req.query.room, 30) } : { ...defaultStay(), room: clean(req.query.room, 30) };
  const errors = searched ? validateStay(values.check_in, values.check_out, values.guests) : {};
  let results = null;
  if (searched && !Object.keys(errors).length) {
    results = q.rooms.all().map((r) => ({ ...r, left: unitsLeft(r, values.check_in, values.check_out), fits: r.max_guests >= values.guests, quote: quote(r, values.check_in, values.check_out) }))
      .sort((a, b) => (b.left > 0 && b.fits) - (a.left > 0 && a.fits) || a.sort - b.sort);
  }
  res.status(Object.keys(errors).length ? 422 : 200).send(views.stay(req.ctx({ values, errors, results, n: results ? nights(values.check_in, values.check_out) : 0 })));
});

app.get('/book', requireUser, (req, res, next) => {
  const room = q.room.get(clean(req.query.room, 30));
  const v = { check_in: clean(req.query.check_in, 10), check_out: clean(req.query.check_out, 10), guests: Number(req.query.guests) || 2 };
  if (!room || Object.keys(validateStay(v.check_in, v.check_out, v.guests)).length) { res.flash('error', 'Please search for your dates first.'); return res.redirect('/stay'); }
  res.send(views.book(req.ctx({ room, values: v, q: quote(room, v.check_in, v.check_out), left: unitsLeft(room, v.check_in, v.check_out) })));
});

app.post('/book', requireUser, (req, res) => {
  const room = q.room.get(clean(req.body.room, 30));
  const v = { check_in: clean(req.body.check_in, 10), check_out: clean(req.body.check_out, 10), guests: Number(req.body.guests), requests: clean(req.body.requests, 400) };
  const errors = room ? validateStay(v.check_in, v.check_out, v.guests) : { form: 'Please choose a room.' };
  if (room && !errors.guests && v.guests > room.max_guests) errors.guests = `${room.name} sleeps up to ${room.max_guests}.`;
  if (!req.body.policy) errors.policy = 'Please confirm you\u2019ve read the cancellation policy.';
  let reference = null;
  if (!Object.keys(errors).length) {
    db.exec('BEGIN IMMEDIATE');
    try {
      if (unitsLeft(room, v.check_in, v.check_out) < 1) { errors.form = 'Sorry, that room was just booked for some of your nights.'; db.exec('ROLLBACK'); }
      else {
        reference = openDb.ref();
        q.insert.run(reference, req.user.id, room.id, v.check_in, v.check_out, v.guests, quote(room, v.check_in, v.check_out).total, v.requests || null);
        db.exec('COMMIT');
      }
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  if (reference) { res.flash('success', 'Your stay is booked. We\u2019ll have the kettle on.'); return res.redirect(`/stays/${reference}`); }
  if (!room) return res.redirect('/stay');
  res.status(422).send(views.book(req.ctx({ room, values: v, errors, q: isISODate(v.check_in) && isISODate(v.check_out) && v.check_out > v.check_in ? quote(room, v.check_in, v.check_out) : { nights: [], total: 0 }, left: 0 })));
});

app.get('/stays/:ref', requireUser, (req, res, next) => {
  const b = q.byRef.get(String(req.params.ref), req.user.id);
  if (!b) return next();
  res.send(views.confirmation(req.ctx({ b, n: nights(b.check_in, b.check_out), canCancel: b.status === 'confirmed' && b.check_in > addDays(today(), 1) })));
});

app.post('/stays/:ref/cancel', requireUser, (req, res) => {
  const b = q.byRef.get(String(req.params.ref), req.user.id);
  if (!b || b.status !== 'confirmed' || b.check_in <= addDays(today(), 1)) res.flash('error', 'Stays can be cancelled online up to 48 hours before arrival. Please call us.');
  else { q.cancel.run(b.id, req.user.id); res.flash('info', `Booking ${b.ref} is cancelled.`); }
  res.redirect('/account');
});

app.get('/account', requireUser, (req, res) => {
  const all = q.mine.all(req.user.id);
  res.send(views.account(req.ctx({
    upcoming: all.filter((b) => b.check_out >= today() && b.status === 'confirmed'),
    past: all.filter((b) => b.check_out < today() || b.status === 'cancelled').reverse(),
  })));
});

app.get('/about', (req, res) => res.send(views.about(req.ctx())));
mountAuth(app, db, views);
mountContact(app, db, views, { topics: ['A booking', 'Weddings and events', 'Group stays', 'Accessibility', 'Something else'] });

app.use((req, res) => res.status(404).send(views.notFound(req.ctx())));
app.use((err, req, res, next) => { console.error(err); res.status(500).send('Something went wrong on our side. Please try again.'); });

const PORT = Number(process.env.PORT) || 3004;
if (require.main === module) app.listen(PORT, () => console.log(`The Saltmarsh House running at http://localhost:${PORT}`));
module.exports = app;
