# Impact Atlas — server development starter

Separate from the static public dashboard. It includes a Flask/SQLite API and a minimal authenticated record-management console. No production data, password, or database is committed. Public GitHub Pages cannot execute Python.

## Local development (synthetic data only)

Python 3.10+; create a virtual environment, install `requirements.txt`, and set a fresh `ATLAS_SECRET` (generate with `python -c "import secrets; print(secrets.token_urlsafe(48))"`). Set `ATLAS_DB` to a writable private path outside any published web directory. Then:

```
python server.py --local add-user demo-admin Administrator
python server.py --local add-user demo-entry "Data Entry" --country Kenya
python server.py --local add-user demo-manager "Country Manager" --country Kenya
python server.py --local serve
```

Passwords are prompted, minimum 12 characters. Open http://127.0.0.1:8000. The server binds to loopback only. The public dashboard is still browser-local and is NOT connected to this server.

## Implemented in this starter
- Password hashing, session cookies, CSRF checks, basic login throttling.
- Server-side role and country checks, record validation, SQLite storage.
- Draft/edit/submit/approve/return transitions, optimistic record version checks.
- Server-side audit table, authenticated record export, CLI SQLite backup.

`python server.py backup /private/new-backup.sqlite3` creates a new backup file. Protect backups and test restoration separately.

## Before production
Use managed identity/SSO, TLS, a production WSGI server, managed database and secrets, robust distributed login throttling, centralized tamper-resistant logging, recovery testing, monitoring, independent security assessment and approved hosting. Integrate the public dashboard with authenticated API contracts after design review. External API credentials, document library access, live GIS site data, offline synchronization and full French localization are not provided. Do not use confidential data. No claim of security certification, penetration testing or production readiness.
