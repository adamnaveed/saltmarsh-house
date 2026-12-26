'use strict';
const { html, raw } = require('../lib/html');
const { csrfField, field, select, formError, flashBox, honeypot } = require('../lib/forms');
const { fmt, money } = require('../lib/dates');

const NAV = [['/rooms', 'Rooms'], ['/stay', 'Availability'], ['/about', 'The house'], ['/contact', 'Contact']];
const navLink = (path) => ([href, label]) => html`<li><a href="${href}" ${path === href || (href === '/rooms' && path.startsWith('/rooms/')) ? raw('aria-current="page"') : ''}>${label}</a></li>`;
const wave = raw('<svg class="wave" viewBox="0 0 120 12" aria-hidden="true"><path d="M0 6c10-8 20-8 30 0s20 8 30 0 20-8 30 0 20 8 30 0" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>');
const long = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };

function layout(ctx, { title, body, bodyClass = '' }) {
  const { user, path, flash, csrf } = ctx;
  return `<!doctype html>${html`<html lang="en-GB">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title ? `${title} | The Saltmarsh House` : 'The Saltmarsh House | A small hotel by the sea'}</title>
  <meta name="description" content="Twelve rooms between the dunes and the saltmarsh. Check availability and book your stay online.">
  <link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/css/style.css">
  <script src="/js/site.js" defer></script>
</head>
<body class="${bodyClass}">
  <a class="skip" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/" aria-label="The Saltmarsh House home"><span class="the">The</span> Saltmarsh House</a>
      <nav class="main-nav" aria-label="Main"><ul>${NAV.map(navLink(path))}</ul></nav>
      <div class="head-actions">
        ${user ? html`<a class="account-link" href="/account">My stays</a>` : html`<a class="account-link" href="/login">Sign in</a>`}
        <a class="btn btn-sea btn-sm" href="/stay">Book a stay</a>
      </div>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="mobile-nav"><span class="sr-only">Menu</span><span class="bars" aria-hidden="true"></span></button>
    </div>
    <nav id="mobile-nav" class="mobile-nav" aria-label="Mobile"><ul>${NAV.map(navLink(path))}<li>${user ? html`<a href="/account">My stays</a>` : html`<a href="/login">Sign in</a>`}</li></ul></nav>
  </header>
  <main id="main">
    ${flash ? html`<div class="wrap flash-wrap">${flashBox(flash)}</div>` : ''}
    ${raw(body)}
  </main>
  <footer class="site-footer">
    <div class="wrap foot-grid">
      <div><p class="brand brand-foot"><span class="the">The</span> Saltmarsh House</p><p>Twelve rooms between the dunes and the marsh.</p>${wave}</div>
      <div><h2>Find us</h2><p>Marsh Lane, Holtby Staithe<br>North Coast</p></div>
      <div><h2>Reception</h2><p>Open 7am to 11pm<br>(555) 016-9032<br><a href="mailto:stay@saltmarshhouse.example">stay@saltmarshhouse.example</a></p></div>
      <div><h2>Explore</h2><ul class="foot-links">${NAV.map(([h, l]) => html`<li><a href="${h}">${l}</a></li>`)}</ul>
        ${user ? html`<form method="post" action="/logout">${csrfField(csrf)}<button class="link-btn" type="submit">Sign out</button></form>` : ''}</div>
    </div>
    <p class="wrap foot-note">The Saltmarsh House is a fictional hotel. Concept website built for a design and development portfolio.</p>
  </footer>
</body></html>`}`;
}

function searchForm(v = {}, e = {}, { compact = false, room } = {}) {
  return html`<form class="search${compact ? ' compact' : ''}" method="get" action="/stay" novalidate>
    ${room ? html`<input type="hidden" name="room" value="${room}">` : ''}
    ${field({ label: 'Check in', name: 'check_in', type: 'date', value: v.check_in, error: e.check_in, required: true })}
    ${field({ label: 'Check out', name: 'check_out', type: 'date', value: v.check_out, error: e.check_out, required: true })}
    ${select({ label: 'Guests', name: 'guests', options: [1, 2, 3, 4].map((n) => [n, `${n} ${n === 1 ? 'guest' : 'guests'}`]), value: v.guests, error: e.guests })}
    <button class="btn btn-sea" type="submit">Check availability</button>
  </form>`;
}

const roomFacts = (r) => html`<ul class="facts"><li>${r.size_sqm} m\u00b2</li><li>${r.bed} bed</li><li>Sleeps ${r.max_guests}</li><li>${r.view} view</li></ul>`;

function roomCard(r) {
  return html`<article class="room-card">
    <a href="/rooms/${r.slug}" class="room-img"><img src="/img/${r.image}" alt="${r.name}: illustration of the room"></a>
    <div class="room-body">
      <h3><a href="/rooms/${r.slug}">${r.name}</a></h3>
      <p>${r.summary}</p>
      ${roomFacts(r)}
      <p class="from">From <strong>${money(r.rate_cents)}</strong> a night</p>
    </div>
  </article>`;
}

function home(ctx) {
  const { rooms, defaults } = ctx;
  return layout(ctx, { bodyClass: 'page-home', body: html`
<section class="hero">
  <div class="wrap hero-copy">
    <p class="eyebrow">A small hotel by the sea</p>
    <h1>Twelve rooms, one tide, <em>no hurry.</em></h1>
    <p class="lede">A Georgian house between the dunes and the saltmarsh, with a kitchen that cooks what the boats and the garden bring in.</p>
  </div>
  <div class="wrap"><div class="search-card">${searchForm(defaults)}</div></div>
</section>

<section class="section wrap intro-grid">
  <div>
    <p class="eyebrow">Welcome</p>
    <h2>Come for the sea air. Stay for supper.</h2>
  </div>
  <div class="intro-copy">
    <p>The Saltmarsh House was a harbourmaster\u2019s home for two hundred years. Today it has twelve rooms, a dining room that seats thirty, and a garden that runs down to the marsh. Bikes, binoculars and wellies are free to borrow.</p>
    <a class="arrow" href="/about">About the house \u2192</a>
  </div>
</section>

<section class="section rooms-section">
  <div class="wrap">
    <div class="head-row"><div><p class="eyebrow">Rooms and suites</p><h2>Six ways to wake up here</h2></div><a class="arrow" href="/rooms">All rooms \u2192</a></div>
    <div class="room-grid">${rooms.slice(0, 3).map(roomCard)}</div>
  </div>
</section>

<section class="section wrap experiences">
  <p class="eyebrow center">While you\u2019re here</p>
  <h2 class="center">Days shaped by the tide</h2>
  <div class="exp-grid">
    ${[['Sea swimming', 'Robes, towels and tide times at the door. Hot chocolate when you\u2019re back.', '01'],
       ['Birding on the marsh', 'Over 200 species a year. Our guide walks out every Saturday at dawn.', '02'],
       ['Supper in the dining room', 'Four courses from the boats and the garden, served from 7pm.', '03']]
      .map(([t, d, n]) => html`<article class="exp"><span class="exp-num">${n}</span><h3>${t}</h3><p>${d}</p></article>`)}
  </div>
</section>

<section class="dusk">
  <div class="wrap dusk-inner">
    <p class="dusk-quote">\u201cThe kind of quiet you can hear.\u201d</p>
    <a class="btn btn-light" href="/stay">Plan your stay</a>
  </div>
</section>` .s });
}

function rooms(ctx) {
  return layout(ctx, { title: 'Rooms', body: html`
<section class="page-hero wrap"><p class="eyebrow">Rooms and suites</p><h1>Rooms with a view of something lovely</h1><p class="lede">Every room has a proper bed, good linen, a fast shower and no televisions. Rates include breakfast.</p></section>
<section class="wrap room-grid room-grid-all">${ctx.rooms.map(roomCard)}</section>` .s });
}

function room(ctx) {
  const { room: r, others, defaults } = ctx;
  return layout(ctx, { title: r.name, body: html`
<section class="wrap crumbs"><a href="/rooms">Rooms</a> / <span aria-current="page">${r.name}</span></section>
<section class="wrap room-hero">
  <img src="/img/${r.image}" alt="${r.name}: illustration of the room">
  <div class="room-info">
    <p class="eyebrow">${r.view} view</p>
    <h1>${r.name}</h1>
    <p class="lede">${r.description}</p>
    ${roomFacts(r)}
    <h2 class="h-small">In the room</h2>
    <ul class="amenities">${r.amenities.split('\n').map((a) => html`<li>${a}</li>`)}</ul>
    <p class="from big">From <strong>${money(r.rate_cents)}</strong> a night, breakfast included</p>
  </div>
</section>
<section class="wrap"><div class="search-card inline"><h2 class="h-small">Check dates for the ${r.name}</h2>${searchForm(defaults, {}, { room: r.slug })}</div></section>
<section class="section wrap"><h2>Other rooms you might like</h2><div class="room-grid">${others.map(roomCard)}</div></section>` .s });
}

function stay(ctx) {
  const { values: v, errors: e, results, n, user } = ctx;
  const qs = (r) => `?${new URLSearchParams({ room: r.slug, check_in: v.check_in, check_out: v.check_out, guests: v.guests })}`;
  return layout(ctx, { title: 'Availability', body: html`
<section class="page-hero wrap"><p class="eyebrow">Availability</p><h1>When would you like to come?</h1><p class="lede">Book up to six months ahead, for up to 14 nights. Friday and Saturday nights are 20% more.</p></section>
<section class="wrap"><div class="search-card inline">${searchForm(v, e)}</div></section>
<section class="wrap results">
  ${results ? html`<h2 class="h-small">${n} ${n === 1 ? 'night' : 'nights'}, ${fmt(v.check_in, long)} to ${fmt(v.check_out, long)}, ${v.guests} ${v.guests === 1 ? 'guest' : 'guests'}</h2>
  <ul class="result-list">${results.map((r) => {
    const ok = r.left > 0 && r.fits;
    return html`<li class="result${ok ? '' : ' unavailable'}${v.room === r.slug ? ' highlight' : ''}">
      <img src="/img/${r.image}" alt="">
      <div class="result-main"><h3><a href="/rooms/${r.slug}">${r.name}</a></h3><p>${r.summary}</p>${roomFacts(r)}</div>
      <div class="result-price">
        ${ok ? html`<p class="total">${money(r.quote.total)}</p><p class="per">for ${n} ${n === 1 ? 'night' : 'nights'}, breakfast included</p>
          ${r.left <= 1 ? html`<p class="scarce">Last one left for these dates</p>` : ''}
          <a class="btn btn-sea btn-sm" href="${user ? `/book${qs(r)}` : `/login?next=${encodeURIComponent(`/book${qs(r)}`)}`}">${user ? 'Book this room' : 'Sign in to book'}</a>`
        : html`<p class="na">${r.fits ? 'Fully booked on some of these nights' : `Sleeps up to ${r.max_guests}`}</p>`}
      </div>
    </li>`;
  })}</ul>` : html`<p class="hint center">Choose your dates above to see rooms and prices.</p>`}
</section>` .s });
}

function book(ctx) {
  const { room: r, values: v, errors: e = {}, q, csrf, user } = ctx;
  const n = q.nights.length;
  return layout(ctx, { title: 'Confirm your stay', body: html`
<section class="page-hero wrap"><p class="eyebrow">Confirm your stay</p><h1>${r.name}</h1></section>
<section class="wrap book-grid">
  <form class="panel form" method="post" action="/book" novalidate>
    ${csrfField(csrf)}<input type="hidden" name="room" value="${r.slug}"><input type="hidden" name="check_in" value="${v.check_in}"><input type="hidden" name="check_out" value="${v.check_out}">
    ${formError(e)}${e.check_in ? html`<div class="alert-error">${e.check_in}</div>` : ''}${e.check_out ? html`<div class="alert-error">${e.check_out}</div>` : ''}
    <h2 class="h-small">Guest details</h2>
    <p class="guest-line">Booking as <strong>${user.name}</strong> (${user.email})</p>
    ${select({ label: 'Guests', name: 'guests', options: Array.from({ length: r.max_guests }, (_, i) => [i + 1, `${i + 1} ${i ? 'guests' : 'guest'}`]), value: v.guests, error: e.guests })}
    ${field({ label: 'Anything we can prepare?', name: 'requests', type: 'textarea', value: v.requests, hint: 'Arrival time, a cot, a dog bed, an anniversary\u2026', attrs: 'rows="4" maxlength="400"' })}
    <div class="policy${e.policy ? ' has-error' : ''}"><label class="check"><input type="checkbox" name="policy" value="1"> I understand the stay is free to cancel up to 48 hours before arrival, and the balance is paid at check-out.</label>${e.policy ? html`<p class="error">${e.policy}</p>` : ''}</div>
    <button class="btn btn-sea btn-block" type="submit">Confirm booking</button>
    <p class="hint center">Demo site: no payment details are collected.</p>
  </form>
  <aside class="panel summary">
    <img src="/img/${r.image}" alt="">
    <h2 class="h-small">${fmt(v.check_in, long)} to ${fmt(v.check_out, long)}</h2>
    <table class="nightly"><caption class="sr-only">Nightly rates</caption><tbody>
      ${q.nights.map((x) => html`<tr><th scope="row">${fmt(x.date, { weekday: 'short', day: 'numeric', month: 'short' })}${x.weekend ? html` <span class="wk">weekend</span>` : ''}</th><td>${money(x.cents)}</td></tr>`)}
    </tbody><tfoot><tr><th scope="row">${n} ${n === 1 ? 'night' : 'nights'} total</th><td>${money(q.total)}</td></tr></tfoot></table>
    <p class="hint">Includes breakfast, VAT and free parking.</p>
  </aside>
</section>` .s });
}

function confirmation(ctx) {
  const { b, n, canCancel, csrf } = ctx;
  return layout(ctx, { title: 'Your stay', body: html`
<section class="section wrap confirm">
  <div class="confirm-card">
    <img src="/img/${b.image}" alt="">
    <div class="confirm-body">
      <p class="eyebrow">${b.status === 'cancelled' ? 'Cancelled' : 'Booking confirmed'} \u00b7 ${b.ref}</p>
      <h1>${b.room_name}</h1>
      <dl class="confirm-grid">
        <div><dt>Check in</dt><dd>${fmt(b.check_in, long)}<span>from 3pm</span></dd></div>
        <div><dt>Check out</dt><dd>${fmt(b.check_out, long)}<span>by 11am</span></dd></div>
        <div><dt>Guests</dt><dd>${b.guests}</dd></div>
        <div><dt>Total</dt><dd>${money(b.total_cents)}<span>${n} ${n === 1 ? 'night' : 'nights'}, pay at check-out</span></dd></div>
      </dl>
      ${b.requests ? html`<p class="muted">Your note: \u201c${b.requests}\u201d</p>` : ''}
      <div class="confirm-actions">
        <a class="btn btn-sea" href="/account">My stays</a>
        ${canCancel ? html`<form method="post" action="/stays/${b.ref}/cancel">${csrfField(csrf)}<button class="link-btn" type="submit">Cancel this stay</button></form>` : ''}
      </div>
    </div>
  </div>
</section>` .s });
}

function stayRow(b, csrf) {
  return html`<li class="stay-row${b.status === 'cancelled' ? ' cancelled' : ''}">
    <img src="/img/${b.image}" alt="">
    <div><h3><a href="/stays/${b.ref}">${b.room_name}</a></h3><p>${fmt(b.check_in, long)} to ${fmt(b.check_out, long)} \u00b7 ${b.guests} ${b.guests === 1 ? 'guest' : 'guests'}</p><p class="ref">${b.ref} \u00b7 ${money(b.total_cents)}</p></div>
    <span class="pill">${b.status === 'cancelled' ? 'Cancelled' : 'Confirmed'}</span>
  </li>`;
}

function account(ctx) {
  const { user, upcoming, past, csrf } = ctx;
  return layout(ctx, { title: 'My stays', body: html`
<section class="page-hero wrap acct-head"><div><p class="eyebrow">My stays</p><h1>Hello, ${user.name.split(' ')[0]}</h1><p class="lede">${user.email}</p></div><a class="btn btn-sea" href="/stay">Book another stay</a></section>
<section class="wrap acct">
  <h2 class="h-small">Coming up</h2>
  ${upcoming.length ? html`<ul class="stay-list">${upcoming.map((b) => stayRow(b, csrf))}</ul>` : html`<p class="muted">No upcoming stays. <a href="/stay">Check availability</a>.</p>`}
  <h2 class="h-small">Past and cancelled</h2>
  ${past.length ? html`<ul class="stay-list">${past.map((b) => stayRow(b, csrf))}</ul>` : html`<p class="muted">Nothing here yet.</p>`}
</section>` .s });
}

function about(ctx) {
  return layout(ctx, { title: 'The house', body: html`
<section class="page-hero wrap"><p class="eyebrow">The house</p><h1>A harbourmaster\u2019s house, <em>opened up</em></h1></section>
<section class="wrap about-grid">
  <img src="/img/dusk.jpg" alt="Illustration of the sun setting over the dunes">
  <div class="prose">
    <p class="lede">Built in 1789 for the harbourmaster of Holtby Staithe, the house watched over the quay for two centuries before falling quiet in the 1990s.</p>
    <p>We restored it slowly over three winters, keeping the sash windows, the flagstone hall and the wonky staircase. The rooms are named for what you see from them.</p>
    <h2 class="h-small">What we believe</h2>
    <ul class="amenities"><li>Small is better: twelve rooms, never more</li><li>Local first: suppliers within 25 miles</li><li>Leave it better: solar roof, rainwater, no single-use plastic</li></ul>
  </div>
</section>
<section class="section wrap stats-row">
  <div><strong>1789</strong><span>the house was built</span></div><div><strong>12</strong><span>rooms and suites</span></div><div><strong>200+</strong><span>bird species on the marsh</span></div><div><strong>2 min</strong><span>walk to the beach</span></div>
</section>` .s });
}

function contact(ctx) {
  const { values: v, errors: e, csrf, topics } = ctx;
  return layout(ctx, { title: 'Contact', body: html`
<section class="page-hero wrap"><p class="eyebrow">Contact</p><h1>Get in touch</h1><p class="lede">Questions about a stay, an event or accessibility? Reception replies within the day.</p></section>
<section class="wrap contact-grid">
  <form class="panel form" method="post" action="/contact" novalidate>${csrfField(csrf)}${honeypot()}${formError(e)}
    <div class="form-row">${field({ label: 'Name', name: 'name', value: v.name, error: e.name, required: true, autocomplete: 'name' })}${field({ label: 'Email', name: 'email', type: 'email', value: v.email, error: e.email, required: true, autocomplete: 'email' })}</div>
    ${select({ label: 'Topic', name: 'topic', options: [['', 'Choose a topic'], ...topics], value: v.topic, error: e.topic })}
    ${field({ label: 'Message', name: 'body', type: 'textarea', value: v.body, error: e.body, required: true })}
    <button class="btn btn-sea" type="submit">Send message</button>
  </form>
  <aside class="contact-side panel">
    <h2 class="h-small">Getting here</h2>
    <p>By train to Holtby Junction, then the coast bus (every 30 minutes) to the Staithe. Free parking for guests, with two car chargers.</p>
    <h2 class="h-small">Reception</h2><p>7am to 11pm<br>(555) 016-9032<br><a href="mailto:stay@saltmarshhouse.example">stay@saltmarshhouse.example</a></p>
    <img src="/img/hero.jpg" alt="">
  </aside>
</section>` .s });
}

function authShell(ctx, { title, heading, intro, form, alt }) {
  return layout(ctx, { title, body: html`<section class="auth wrap"><div class="auth-art" aria-hidden="true"><img src="/img/dusk.jpg" alt=""></div><div class="panel auth-card"><h1>${heading}</h1><p class="muted">${intro}</p>${raw(form)}<p class="auth-alt">${raw(alt)}</p></div></section>`.s });
}
function login(ctx) {
  const { values: v, errors: e, csrf, next } = ctx;
  return authShell(ctx, { title: 'Sign in', heading: 'Welcome back', intro: 'Sign in to book and manage your stays.',
    form: html`<form class="form" method="post" action="/login" novalidate>${csrfField(csrf)}${next ? html`<input type="hidden" name="next" value="${next}">` : ''}${formError(e)}
      ${field({ label: 'Email', name: 'email', type: 'email', value: v.email, required: true, autocomplete: 'email' })}
      ${field({ label: 'Password', name: 'password', type: 'password', required: true, autocomplete: 'current-password' })}
      <button class="btn btn-sea btn-block" type="submit">Sign in</button><p class="hint center">Demo guest: demo@saltmarshhouse.test / saltdemo</p></form>`.s,
    alt: html`First stay with us? <a href="/signup${next ? `?next=${encodeURIComponent(next)}` : ''}">Create an account</a>`.s });
}
function signup(ctx) {
  const { values: v, errors: e, csrf, next } = ctx;
  return authShell(ctx, { title: 'Create an account', heading: 'Create an account', intro: 'Book faster and keep all your stays together.',
    form: html`<form class="form" method="post" action="/signup" novalidate>${csrfField(csrf)}${next ? html`<input type="hidden" name="next" value="${next}">` : ''}${formError(e)}
      ${field({ label: 'Full name', name: 'name', value: v.name, error: e.name, required: true, autocomplete: 'name' })}
      ${field({ label: 'Email', name: 'email', type: 'email', value: v.email, error: e.email, required: true, autocomplete: 'email' })}
      ${field({ label: 'Password', name: 'password', type: 'password', error: e.password, required: true, autocomplete: 'new-password', hint: 'At least 8 characters.' })}
      <button class="btn btn-sea btn-block" type="submit">Create account</button></form>`.s,
    alt: html`Already have an account? <a href="/login">Sign in</a>`.s });
}
function notFound(ctx) {
  return layout(ctx, { title: 'Not found', body: html`<section class="page-hero wrap center"><p class="eyebrow">404</p><h1>Lost at sea</h1><p class="lede mx">We couldn\u2019t find that page. The tide may have taken it.</p><a class="btn btn-sea" href="/">Back to the house</a></section>`.s });
}

module.exports = { home, rooms, room, stay, book, confirmation, account, about, contact, login, signup, notFound };
