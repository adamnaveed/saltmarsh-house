'use strict';
// Local-date helpers working with 'YYYY-MM-DD' strings.
const pad = (n) => String(n).padStart(2, '0');
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => toISO(new Date());
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return toISO(d); };
const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T12:00:00`).getTime());
const nights = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
const fmt = (iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', opts);
const weekday = (iso) => new Date(`${iso}T12:00:00`).getDay(); // 0 = Sunday
const money = (cents, cur = '£') => `${cur}${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
module.exports = { toISO, today, addDays, isISODate, nights, fmt, weekday, money };
