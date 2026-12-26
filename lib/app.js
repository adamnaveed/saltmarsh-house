'use strict';
const path = require('node:path');
const express = require('express');
const {
  hashPassword, verifyPassword, sessionMiddleware, csrfProtect,
  tooManyAttempts, recordFailure,
} = require('./auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const clean = (v, max = 500) => String(v ?? '').trim().slice(0, max);
const safeNext = (n) => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : null);

/** Express app with security headers, static files, DB sessions, CSRF and per-request locals. */
function createApp({ root, db }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');

  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; " +
        "font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'DENY',
    });
    next();
  });
  app.use(express.static(path.join(root, 'public'), { maxAge: '1h' }));
  app.use(express.urlencoded({ extended: false, limit: '50kb' }));
  app.use(sessionMiddleware(db));
  app.use(csrfProtect);

  // ctx() builds the data every view receives.
  app.use((req, res, next) => {
    req.ctx = (extra = {}) => ({
      user: req.user, csrf: req.session.csrf, flash: req.flash, path: req.path,
      values: {}, errors: {}, ...extra,
    });
    next();
  });
  return app;
}

/** Sign-up, sign-in and sign-out routes shared by every site. */
function mountAuth(app, db, views, { afterLogin = '/account' } = {}) {
  const findByEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const insertUser = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');

  app.get('/login', (req, res) => {
    if (req.user) return res.redirect(afterLogin);
    res.send(views.login(req.ctx({ next: safeNext(req.query.next) })));
  });

  app.post('/login', (req, res) => {
    const email = clean(req.body.email, 254).toLowerCase();
    const password = String(req.body.password ?? '');
    const next = safeNext(req.body.next);
    const key = `${req.ip}|${email}`;
    if (tooManyAttempts(key)) {
      return res.status(429).send(views.login(req.ctx({
        next, values: { email }, errors: { form: 'Too many attempts. Please wait 15 minutes and try again.' },
      })));
    }
    const user = findByEmail.get(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      recordFailure(key);
      return res.status(401).send(views.login(req.ctx({
        next, values: { email }, errors: { form: 'That email and password don\u2019t match an account.' },
      })));
    }
    req.login(user.id);
    res.flash('success', `Welcome back, ${user.name.split(' ')[0]}.`);
    res.redirect(next || afterLogin);
  });

  app.get('/signup', (req, res) => {
    if (req.user) return res.redirect(afterLogin);
    res.send(views.signup(req.ctx({ next: safeNext(req.query.next) })));
  });

  app.post('/signup', (req, res) => {
    const values = { name: clean(req.body.name, 80), email: clean(req.body.email, 254).toLowerCase() };
    const password = String(req.body.password ?? '');
    const next = safeNext(req.body.next);
    const errors = {};
    if (values.name.length < 2) errors.name = 'Please enter your name.';
    if (!EMAIL_RE.test(values.email)) errors.email = 'Please enter a valid email address.';
    if (password.length < 8) errors.password = 'Use at least 8 characters.';
    if (!errors.email && findByEmail.get(values.email)) errors.email = 'An account with this email already exists.';
    if (Object.keys(errors).length) {
      return res.status(422).send(views.signup(req.ctx({ next, values, errors })));
    }
    const { lastInsertRowid } = insertUser.run(values.name, values.email, hashPassword(password));
    req.login(Number(lastInsertRowid));
    res.flash('success', `Your account is ready, ${values.name.split(' ')[0]}.`);
    res.redirect(next || afterLogin);
  });

  app.post('/logout', (req, res) => {
    req.logout();
    res.flash('info', 'You\u2019ve been signed out.');
    res.redirect('/');
  });
}

/** Contact form: validates, stores the message in the database. */
function mountContact(app, db, views, { topics = [] } = {}) {
  const insert = db.prepare('INSERT INTO messages (name, email, topic, body) VALUES (?, ?, ?, ?)');
  app.get('/contact', (req, res) => {
    res.send(views.contact(req.ctx({ values: { name: req.user?.name, email: req.user?.email }, topics })));
  });
  app.post('/contact', (req, res) => {
    const values = {
      name: clean(req.body.name, 80), email: clean(req.body.email, 254),
      topic: clean(req.body.topic, 60), body: clean(req.body.body, 4000),
    };
    const errors = {};
    if (values.name.length < 2) errors.name = 'Please enter your name.';
    if (!EMAIL_RE.test(values.email)) errors.email = 'Please enter a valid email address.';
    if (topics.length && !topics.includes(values.topic)) errors.topic = 'Please choose a topic.';
    if (values.body.length < 10) errors.body = 'Tell us a little more (10 characters or more).';
    if (String(req.body.website ?? '') !== '') errors.form = 'Something went wrong.'; // honeypot
    if (Object.keys(errors).length) {
      return res.status(422).send(views.contact(req.ctx({ values, errors, topics })));
    }
    insert.run(values.name, values.email, values.topic || null, values.body);
    res.flash('success', 'Thanks, your message is in. We reply within one working day.');
    res.redirect('/contact');
  });
}

module.exports = { createApp, mountAuth, mountContact, clean, EMAIL_RE, safeNext };
