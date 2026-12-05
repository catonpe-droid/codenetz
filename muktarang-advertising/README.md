# Muktarang AdDesk
Responsive browser demo: index.html. Public GitHub Pages is for fictitious data only. No customer records, credentials or bank details are committed.

## Private deployment (Google Apps Script)
1. Create a private Google Sheet. Copy its ID from its URL.
2. Extensions > Apps Script. Paste Code.gs into the script editor and create an HTML file named Index. Paste the complete index.html into Index.
3. Project Settings > Script properties: SPREADSHEET_ID and ALLOWED_EMAILS (comma-separated authorized Google accounts).
4. Deploy > New deployment > Web app. Execute as owner; restrict access to your own account or your organization's Google Workspace domain. Never enable anonymous access. If active-user email is unavailable, authorization denies access; configure a supported identity deployment.
5. Open the private deployment URL, authorize required access, and test as an authorized and unauthorized user. Keep the Sheet private. The server saves serialized workspace snapshots with a revision check and locking; version history remains in Workspace. Set up separate scheduled Sheet backups before launch.
6. Set verified payment information in Settings, and configure advertisement rates. No bank or tax details have been assumed.

## Features
Dashboard with period filters, multi-platform bookings, editable rate master, invoices, three print layouts, partial payments, receipts, publication tracker, advertiser directory, CSV report, audit history and JSON export. Browser print dialog saves PDF. WhatsApp and mail compose a message; attach the generated PDF manually.

## Limitations / production checklist
This is a first functional prototype, not a certified billing system. No direct binary artwork upload (private Drive links only), UPI QR generation, native XLSX, automatic email PDF delivery, or differentiated role permissions. The backend is a bounded snapshot store (2 MB workspace, revision conflict rejection) with authenticated allowlist access, not a relational database. Audit timestamps/actions in the UI are client supplied; server snapshots include author and timestamp. Invoice calculations and immutable payments are server checked, but full financial/legal review, UI end-to-end tests, access tests, backup restore tests and reference invoice comparison are still required. Existing invoice, bank information, UPI and applicable GST were not supplied. Demo has local browser persistence only. Do not enter real records until private deployment is validated.
