# Multiple reporting databases

Set REPORT_DATABASES to a JSON array in the server environment (or `.env` for local development). Do not commit credentials. Each entry has unique `id`, display `label`, `server`, numeric `port`, `database`, `user`, `password`, and optional `caFile` pointing to a trusted SQL Server CA certificate. Fill in placeholders locally:

```dotenv
REPORT_DATABASES='[{"id":"branch1","label":"Branch 1","server":"sql-host-1","port":1433,"database":"reporting1","user":"report_reader","password":"replace-me"},{"id":"branch2","label":"Branch 2","server":"sql-host-2","port":1433,"database":"reporting2","user":"report_reader","password":"replace-me"}]'
```

Restart after changing configuration. If REPORT_DATABASES is absent, the existing connection is used. Only IDs and labels are sent to the browser; credentials stay on the server. Each database must contain the expected report objects and use a restricted SQL account. TLS certificate verification is required.

This application does not yet authenticate users or authorize database access. Use only for trusted local development with test data. Implement per-user database and report authorization and audit logging before deploying or using banking data; a browser-selected ID is not authorization.
