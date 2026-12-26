'use strict';
const { html, raw } = require('./html');

const csrfField = (csrf) => html`<input type="hidden" name="_csrf" value="${csrf}">`;

/** Labelled input with hint + inline error, wired up with aria-describedby. */
function field({ label, name, type = 'text', value, error, required = false, autocomplete, hint, attrs = '', id }) {
  const fid = id || `f-${name}`;
  const describedBy = [hint && `${fid}-hint`, error && `${fid}-err`].filter(Boolean).join(' ');
  const control = type === 'textarea'
    ? html`<textarea id="${fid}" name="${name}" rows="5" ${required ? raw('required') : ''} ${describedBy ? raw(`aria-describedby="${describedBy}"`) : ''} ${error ? raw('aria-invalid="true"') : ''} ${raw(attrs)}>${value}</textarea>`
    : html`<input id="${fid}" name="${name}" type="${type}" value="${type === 'password' ? '' : value}" ${required ? raw('required') : ''} ${autocomplete ? raw(`autocomplete="${autocomplete}"`) : ''} ${describedBy ? raw(`aria-describedby="${describedBy}"`) : ''} ${error ? raw('aria-invalid="true"') : ''} ${raw(attrs)}>`;
  return html`<div class="field${error ? ' has-error' : ''}">
    <label for="${fid}">${label}${required ? '' : raw(' <span class="optional">(optional)</span>')}</label>
    ${control}
    ${hint ? html`<p class="hint" id="${fid}-hint">${hint}</p>` : ''}
    ${error ? html`<p class="error" id="${fid}-err">${error}</p>` : ''}
  </div>`;
}

function select({ label, name, options, value, error, required = true, id }) {
  const fid = id || `f-${name}`;
  return html`<div class="field${error ? ' has-error' : ''}">
    <label for="${fid}">${label}</label>
    <select id="${fid}" name="${name}" ${required ? raw('required') : ''} ${error ? raw(`aria-invalid="true" aria-describedby="${fid}-err"`) : ''}>
      ${options.map((o) => {
        const [v, t] = Array.isArray(o) ? o : [o, o];
        return html`<option value="${v}" ${String(v) === String(value ?? '') ? raw('selected') : ''}>${t}</option>`;
      })}
    </select>
    ${error ? html`<p class="error" id="${fid}-err">${error}</p>` : ''}
  </div>`;
}

const formError = (errors) => (errors && errors.form ? html`<div class="alert alert-error" role="alert">${errors.form}</div>` : '');

const flashBox = (flash) => (flash ? html`<div class="flash flash-${flash.type}" role="status">${flash.msg}</div>` : '');

const honeypot = () => raw('<div class="hp" aria-hidden="true"><label>Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label></div>');

module.exports = { csrfField, field, select, formError, flashBox, honeypot };
