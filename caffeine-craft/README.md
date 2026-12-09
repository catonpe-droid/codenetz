# Caffeine Craft Roasters Private Limited
## Website + commerce workspace — development preview

This folder is isolated from all other Codenetz projects. The site is an original espresso-brown, warm ivory and copper design. The supplied brand logo is represented as an SVG trace. Product names, descriptions, prices, artwork, shipping charges and workshop programmes are illustrative, not verified company offerings. Coffee photography is illustrative third-party Unsplash imagery; confirm rights and replace with approved company photography before launch.

### Preview
- Open index.html from an HTTP server or the existing static hosting path.
- Shop: search, categories, product details, cart, quantity limits, coupon, simulated checkout and pro forma preview.
- Business: manufacturing, franchise, wholesale/B2B, distributorship, workshop interest and general enquiries.
- Owner Dashboard: use the footer link. View KPI cards, product editing, stock adjustment and alerts, orders, cancellation/stock restoration, tracking reference, enquiries by business type, CSV reports, JSON backup, demo settings and launch checklist.
- Test only with fictional details. The dashboard is deliberately public in the demonstration and all records are browser localStorage, not company records. Do not use it for real customer data or payments. No credentials belong in this public repository.
- Demo coupon CRAFT10 (10%). Eight example SKUs. The displayed price, shipping threshold and coupon are editable locally.
- The website is deliberately noindex until approved for launch.

### Server API foundation (separate from the preview)
server/api.php is an independent, untested PHP 8.2+ / PDO SQLite API starter. It is NOT connected to index.html and GitHub Pages cannot execute PHP. Host on a company-controlled HTTPS server. Use a private database directory outside the web root, accessible only to the PHP service user. Configure environment variables on the server, not in Git.
- CC_DB_PATH: absolute private SQLite file path.
- CC_ADMIN_PASSWORD_HASH: password_hash() output generated securely offline for an owner-chosen strong password.
- CC_ORIGIN: exact HTTPS origin of the company-hosted app, no trailing slash.
- CC_ENABLE_TEST_ORDERS: leave unset except in a private staging environment with fictional data.
- CC_TEST_SHIPPING_PAISE: illustrative shipping amount for private staging.
The database starts empty; the owner must load approved SKUs using owner_product and opening stock through owner_stock. Do not copy demo products into the live database without approval. API supports product catalogue, enquiries, simulated order capture with server-calculated prices, atomic stock decrement, stock adjustment, cancellation restoration, session authentication, CSRF, basic IP throttling and audit entries. It is a foundation, not a completed or security-audited live commerce backend.

Endpoint examples (all JSON; query action on server/api.php):
GET catalogue; POST login {password}; GET session; POST logout; POST enquiry; POST order (disabled by default); GET owner_overview; POST owner_product; POST owner_stock; POST owner_lead; POST owner_order.
Owner write endpoints require X-CSRF-Token from login/session and secure session cookie.
Products use integer paise; stock quantity is integer; gst_basis_points is only reference metadata. Taxes are NOT calculated. Orders are test-only and payment status remains Not collected. No production invoices or shipments are created.

### Production delivery checklist and ownership
| Area | Required before go-live |
| --- | --- |
| Ownership | Company-owned GitHub organisation/private repo, registrar, DNS, cloud hosting, business email, payment gateway, courier account and analytics/Search Console. Transfer source and approved assets; assign developer least-privilege access; company retains recovery contacts and MFA. |
| Business details | Registered address, CIN, GSTIN, state, official contact details, support and WhatsApp, food business/FSSAI information where applicable. |
| Product catalogue | Approved SKU, variants, price, stock, actual packaging photos, HSN/GST mapping, ingredients, roast/grind, net quantity, allergens and food declarations as applicable. |
| Commerce backend | Wire frontend to API, implement customer order tracking, secure role-based staff access, MFA, server-side input validation, transactional database and concurrency, logs, expiry/release of reserved stock, restore-tested backups. Evaluate PostgreSQL for national scale. |
| Payment | Company chooses merchant gateway. Sandbox and production credentials stored on server only; create payment order server-side, verify signatures/webhooks, reconcile settlements, refunds and duplicate events; no payment based only on browser callback. |
| GST | Accountant verifies tax treatment, HSN/rates, place of supply, CGST/SGST/IGST, shipping/discount tax treatment, invoice sequence, invoice/credit note records and e-invoicing applicability. The preview is not a tax invoice. |
| Shipping | Company courier account; PIN serviceability, rate quotes, pickup, AWB, tracking, delivery exceptions, returns and refunds. |
| Academy | Confirm actual workshop dates, venue, fees, trainer, seat limits, booking confirmation and cancellation rules. |
| Franchise & B2B | Approved application fields, territory allocation process, CRM follow-up, notifications and private records. |
| Legal & SEO | Approved privacy, terms, return/refund, shipping, grievance and contact disclosures; actual canonical domain, sitemap, page-level metadata, appropriate structured data, analytics consent, accessible and performant pages. Remove noindex only after sign-off. |
| Acceptance | Test real mobile/desktop layouts, accessibility, all forms, auth, rate limits, concurrent orders, inventory restoration, tax samples, payment sandbox/webhooks, courier sandbox and disaster recovery. |
| Handover | Company retains administrator credentials, source code, data export, database backups, integration accounts and renewal control. No shared password in email or source. |

### Verification performed
The committed JavaScript parsed successfully. Nine automated checks with a mocked DOM covered initial catalogue, cart quantity, subtotal/shipping, coupon, test order/stock reduction, cancellation/stock restoration, franchise enquiry, stock adjustment and pro forma warning/rendering. This is not browser-based QA. PHP API runtime, live domain, responsive visual layout, real payment, courier and GST workflows are not verified.

### Reference direction
The supplied references informed the conceptual structure: Blue Tokai (category-led shopping), Subko (craft storytelling), Sleepy Owl (consumer-focused commerce), Cothas (filter coffee and business catalogue). Barista could not be opened in the available browsing environment. No competitor copy or branding was intentionally reused.
