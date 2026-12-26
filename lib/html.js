'use strict';
// Tiny auto-escaping HTML templating: html`<p>${value}</p>` escapes values,
// raw() marks trusted markup, arrays are joined.
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

class Raw {
  constructor(s) { this.s = String(s); }
  toString() { return this.s; }
}

function esc(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(esc).join('');
  return String(v).replace(/[&<>"']/g, (c) => ESC[c]);
}

function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += esc(vals[i]) + strings[i + 1];
  return new Raw(out);
}

const raw = (s) => new Raw(s);

module.exports = { html, raw, esc };
