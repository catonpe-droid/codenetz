# Muktarang AdDesk — CodeNetz UI + Google Sheets API

## Live UI
https://codenetz.cc.cd/muktarang-advertising/

The frontend is hosted in GitHub/Codenetz. Google Apps Script is a JSON-only API; do not copy Index.html into Apps Script for this architecture.

## One-time API deployment
1. In the existing Apps Script project, replace Code.gs with backend/Code.gs from this repository.
2. In Project Settings > Script properties retain the existing SPREADSHEET_ID. Add API_ACCESS_KEY: a unique randomly generated secret of at least 32 characters (prefer 32 random bytes encoded as hex). Generate it in a password manager and keep it private. Never commit, email, or paste it into chat.
3. Deploy > Manage deployments > Edit (pencil) > New version. Execute as Me (owner). Who has access: Anyone (including unauthenticated requests). This is necessary for cross-origin requests from the static UI. Every data operation requires the secret in the HTTPS POST body. GET returns service/version only. Do not share the underlying Google Sheet.
4. Deploy using the existing deployment so its /exec URL stays unchanged. If the URL changes, update API_URL in index.html.
5. Open the CodeNetz UI, enter the API access key. It stays in memory until logout/reload, not in localStorage or the URL. Use a private computer and keep the key secret. To revoke access, rotate API_ACCESS_KEY.
6. Verify GET returns JSON with version 2 and that an unauthenticated POST returns Access denied. Test an authorized login, a synthetic booking, payment, reload, and revision conflict. Cross-origin browser requests must be verified with the actual deployment before using real records.

## Data and limitations
Existing Workspace sheet, revisions and invoice/payment identifiers are preserved by the backend. No schema migration is required if the original backend was used. Demo uses temporary browser memory and does not sync. The API currently uses a single shared administrator key, not per-user roles. Server validates invoice totals, protects existing receipt records, checks revision and locks writes. This remains a bounded snapshot store (2 MB workspace, not a relational database). Set up private scheduled backups and verify restore before launch. Artwork/proof links only; no direct binary uploads. PDF via browser print, CSV export, three invoice layouts, manual attachment sharing. Tax and payment details require verification. Browser CORS and live deployment have not been validated. No real customer data is committed.
