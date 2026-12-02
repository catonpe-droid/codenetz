// Paste the deployed Apps Script /exec URL here after authorization.
const PUJA_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbyOS72E8qqdFCSXex9DZRESBOddIPZi9N1DT2kdRKjvEbF0Ps9GPiaELLJUuaUFzUJR/exec';
(function () {
  const frame = document.getElementById('puja-frame');
  if (!frame) return;
  const src = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(PUJA_WEB_APP_URL) ? PUJA_WEB_APP_URL : 'puja-form.html';
  const section = document.getElementById('puja-registration');
  if (!section) { frame.src = src; return; }
  let opener = null;
  function openForm(trigger) {
    opener = trigger || opener;
    section.hidden = false;
    if (!frame.getAttribute('src')) frame.src = src;
    document.querySelectorAll('[data-puja-open]').forEach(a => a.setAttribute('aria-expanded','true'));
    section.scrollIntoView({behavior: 'smooth', block:'start'});
    document.getElementById('puja-heading').focus({preventScroll:true});
  }
  document.querySelectorAll('[data-puja-open]').forEach(a => a.addEventListener('click',e => {e.preventDefault();openForm(a);}));
  document.getElementById('puja-close').addEventListener('click',() => {
    section.hidden = true;
    document.querySelectorAll('[data-puja-open]').forEach(a => a.setAttribute('aria-expanded','false'));
    if (opener) {opener.focus({preventScroll:true});opener.scrollIntoView({behavior:'smooth',block:'center'});}
  });
  if (location.hash === '#puja-registration') openForm(null);
})();