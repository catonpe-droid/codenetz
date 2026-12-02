// After Apps Script deployment, paste the full /exec Web app URL below.
const PUJA_WEB_APP_URL = '';
if (/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(PUJA_WEB_APP_URL)) {
  document.getElementById('puja-frame').src = PUJA_WEB_APP_URL;
  const fallback = document.getElementById('direct-link');
  fallback.querySelector('a').href = PUJA_WEB_APP_URL;
  fallback.hidden = false;
}