// Progressive enhancement only: every page works without JavaScript.
document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.querySelector('.nav-toggle');
  const nav = toggle && document.getElementById(toggle.getAttribute('aria-controls'));
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }
  // Availability form: refresh as soon as the day or party size changes.
  document.querySelectorAll('form[data-autosubmit]').forEach((form) => {
    form.querySelectorAll('.js-hide').forEach((el) => { el.hidden = true; });
    form.addEventListener('change', () => form.submit());
  });
});
