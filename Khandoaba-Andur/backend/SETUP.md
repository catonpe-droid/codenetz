# Khandoba Admin — one-time setup (no database)
1. Create a separate Cloudflare Worker named khandoba-editor. Use the full backend/khandoba-editor-worker.js file as its Worker code and deploy. Do not replace the Dharashiv Today Worker.
2. In Worker Settings > Variables and Secrets, add encrypted secrets:
   - ADMIN_PASSWORD: a strong unique password of at least 16 characters. The username is admin.
   - GITHUB_TOKEN: GitHub fine-grained personal access token restricted to repository catonpe-droid/codenetz, Contents: Read and write. Set an expiration and keep the token only in Worker Secrets. Never put either secret in GitHub or a URL.
3. For extra login protection configure Cloudflare rate limiting (e.g. the LOGIN_LIMIT binding with a per-IP limit); the Worker supports this optional binding. The public admin login uses a server-signed session held only in browser memory, lasting up to 8 hours.
4. Copy the HTTPS Worker URL into admin/config.js. No /health or /login suffix. Commit the change. /health should report ready=true (this checks configuration, not actual GitHub access).
5. Open https://codenetz.cc.cd/Khandoaba-Andur/admin/ and sign in. Edit a harmless text field, publish, and verify the change on the public site after GitHub Pages deployment. Test a photo upload, article, and logout. 
6. The existing e-seva Google Apps Script is independent and unchanged. The CMS does not use Apps Script, D1, KV or a publishing-key link. All content is public once committed; no sensitive personal information belongs in content.json. GitHub commit history allows rollback by authorized repository maintainers.
Limits: content JSON must stay below ~700 KB, uploads are optimized to JPEG <=620 KB. Admin controls page text, menu labels, banners, image files, videos, news, history cards, informational pages and public contact/payment details; layout/CSS, actual payment gateway, and puja registration backend are not editable by the CMS.
