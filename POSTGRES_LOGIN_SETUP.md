# PostgreSQL login setup

1. Create a PostgreSQL database named `reporting_auth`, and grant a dedicated application role access to it.
2. Run `database/reporting-auth.sql` in that database to create the user and session tables.
3. Add this to the project's private `.env`, replacing the placeholders with the dedicated role credentials. URL-encode special characters in the username and password:

   `AUTH_DATABASE_URL=postgresql://USERNAME:PASSWORD@localhost:5432/reporting_auth`

4. Restart the Nuxt development server so it reads the new environment variable.
5. In PowerShell, set the same connection string for the account-creation process (the project's `.env` is not read by the standalone script):

   `$env:AUTH_DATABASE_URL = 'postgresql://USERNAME:PASSWORD@localhost:5432/reporting_auth'`

6. Run `node scripts/create-report-user.mjs` and enter the username and password interactively. Passwords are stored as salted scrypt hashes.
7. Open the application and sign in. Run the script again to create another account.

The login is a starting point: all authenticated users can access the same reports and databases. Report-level roles, account lockout across multiple server instances, password reset, and account administration are not yet implemented. Use HTTPS for non-local deployment; the session cookie is marked Secure outside development.
