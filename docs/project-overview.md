# MySystem project overview

MySystem is a private web workspace for one owner. It brings daily habits, personal finances, account credentials, and memories together in one place. After signing in, the owner can move between modules from the sidebar.

## Modules and their purpose

| Module | What it does | What it helps you do |
| --- | --- | --- |
| **Habit Tracking** | Logs habits as done, skipped, or missed. Records sleep and shows weighted scores, weekly tracking, progress charts, and a 365-day heatmap. | See which routines are consistent, where you miss days, and how those patterns change over time. |
| **Finance** | Records income and expenses in whole Pakistani rupees. Tracks balances, savings goals, monthly budgets, recurring payments, and money owed. Supports internal transfers between available funds, savings, and goals. | Understand where money went, what is set aside, and what still needs to be paid. All balances and transfers are entries in a personal ledger. |
| **Passwords** | Stores account names, logins, passwords, and custom fields. Supports search, pinned accounts, password generation, and controlled reveal and copy actions. | Find the correct account details when needed and generate unique passwords for different services. |
| **Memories** | Keeps searchable biographies and stories. A profile can include a relationship and biography. A story can have an optional date and links to people. | Preserve details about family and friends and return to the moments you shared. Deleting a profile preserves the stories that linked to it. |
| **Year Letter** | Opens an animated envelope for a year-end reflection and plans for the following year. Saving requires your MySystem password and seals the letter until December 31, 2027 in the app’s timezone. | Write a private letter to your future self and return to it when the countdown ends. |
| **Settings** | Creates, edits, archives, restores, and deletes habits. Switches between the Tangerine, Raspberry, and Pure Ink themes. | Keep the workspace aligned with your current routines. Archiving a habit preserves its history, and later name or weight changes preserve the original snapshots for recorded entries. |

## How the application is built

The **React client** handles navigation, forms, charts, and reading views. The **Express API** checks the owner session, validates requests, and applies business rules. **MongoDB**, accessed through **Mongoose**, stores records, session expiry, and persistent login counters. The repository uses npm workspaces for the client and server. Vite builds the frontend, and Zod validates server inputs and configuration.

In development, the frontend and API run locally. In production, Express can serve the built frontend and API together, or a static frontend can call a separately hosted HTTPS API. Exact frontend origins and cookie settings matter when the services use different hostnames. [Local setup and configuration](../README.md) · [Render deployment guide](render-deployment.md)

Finance calculates balances from ledger entries. MongoDB transactions keep linked updates consistent, including changes to balances and savings goals. The API enforces rules such as rejecting duplicate payments for the same recurring item and period, and preventing savings or goal buckets from being overdrawn. [Finance API and accounting rules](finance-api.md)

## Security controls in the application

### Owner login and sessions

- **Password verification.** The server compares the entered owner password with a bcrypt hash stored in backend configuration. The supplied setup command accepts the password through a hidden prompt. The server rejects login passwords beyond bcrypt’s 72-byte input limit.
- **Server-checked sessions.** Sign-in issues a signed JSON Web Token (JWT) in an `HttpOnly` cookie. Each protected API request also checks the session in MongoDB, so signing out invalidates it on the server. Sessions have a seven-day idle window and a 30-day absolute limit. Production cookies use `Secure`, `SameSite`, and the `__Host-` prefix. [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- **Login throttling.** Persistent MongoDB counters track failed attempts per IP or IPv6 subnet and across all attempts to sign in as the owner. Temporary counters expire automatically. General API requests also have a per-process rate limit.

### Browser and API protections

- **Trusted origins and write requests.** The API checks browser origin and Fetch Metadata headers. Write requests require JSON and the app’s custom request header, which helps prevent another website from submitting a request with the owner’s browser session. Credentialed cross-origin requests use an exact allowlist. [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- **Validation before saving.** The API enforces field types, lengths, allowed values, and request size. It rejects unexpected input and checks the session before parsing JSON on protected routes. Finance checks that transactions use eligible categories, and Memories checks that story links point to people profiles. The client displays biographies and stories as plain text.
- **Response headers.** API responses use `Cache-Control: no-store`. The Express server sets a Content Security Policy that restricts scripts, blocks framing, and limits browser capabilities. It also sends HSTS in production. The separate static frontend’s headers depend on its hosting configuration.

### Data protection and integrity

| Data | How MySystem handles it |
| --- | --- |
| **Passwords** | Encrypts records with AES-256-GCM before saving them to MongoDB. Account lists return summaries, which can include a username or email. The selected account’s full fields load on demand. Revealed values hide after 10 seconds, and the browser attempts to clear an unchanged copied value after 30 seconds when clipboard permissions allow it. Loaded vault details are cleared when the MySystem tab becomes hidden. |
| **Memories** | Encrypts names, relationships, story dates, links, and the entry text before saving them. The library fetches summaries, and the reading pane fetches the full text for the selected entry. Record IDs are bound to the encrypted data. The database still records entry types, IDs, and creation and update times. |
| **Year Letter** | Encrypts the reflection and plans before saving them. Before the opening date, the API returns countdown information and blocks requests to read or edit the text. Owner password confirmation is required to save the letter or edit it after it opens. |
| **Habits and Finance** | Restricts access through the owner session. These modules rely on database and hosting controls for encryption at rest, with TLS configured for production database connections. Finance transactions and Habit history snapshots protect record consistency. |

Passwords, Memories, and Year Letter use the same configured server key with distinct encryption contexts. The running server can decrypt the records when serving the owner. Protecting the backend and keeping the encryption key separate from database backups protects all three modules. [Security model and configuration](../README.md#security-model)

## Security work completed in the latest audit

- Upgraded the dependencies flagged by the registry audit, including Mongoose with its MongoDB driver, Vite, and semver. The final scan on 30 December 2026 reported zero known advisories for that lockfile.
- Grouped IPv6 sign-in attempts by subnet in the persistent limiter. Moved general API rate limiting ahead of JSON parsing, and moved protected JSON parsing behind the session check.
- Added a database check to reject conflicting vault writes. Memories checks entry versions before saving edits, which prevents a stale editor from silently replacing newer text.
- Added authenticated, validated, encrypted storage for Memories. Its tests cover private list responses, story links, concurrent edits, and the behavior when a linked person is deleted.
- Updated the session check so a temporary API or network failure can leave an open workspace in place. A confirmed session rejection still takes the owner to sign-in.

The audit passed 55 unit tests, the production build, and the Finance and security integration suites. The security suite checked that 51 protected method and path combinations rejected unauthenticated requests. The Memories workflow was also checked in Chrome at desktop and mobile widths. The tests used synthetic data in isolated databases. [Audit findings and verification](security-performance-audit.md#follow-up-audit-30-december-2026) · [Endpoint inventory](security-endpoints.json)

## How to manage security over time

1. **Keep secrets in backend configuration.** Use separate values for `ADMIN_PASSWORD_HASH`, `JWT_SECRET`, `VAULT_ENCRYPTION_KEY`, and `MONGODB_URI`. Store them in the hosting provider’s backend secret settings or the ignored `server/.env` file for local development. Keep values out of Git, screenshots, logs, test fixtures, and frontend `VITE_` variables. [OWASP secrets management](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)
2. **Control access to the backend and database.** Use HTTPS, exact frontend origins, and the documented trusted proxy setup. Restrict database network access to the backend and give its database user only the permissions needed for `mysystem`. Enable MFA on the hosting and database provider accounts. MySystem itself currently uses a single owner password. [Deployment guide](render-deployment.md)
3. **Test backups and handle keys deliberately.** Keep an encrypted database backup and a separate, protected backup of the key used for Passwords and Memories. Test a restore in an isolated environment. Plan and verify re-encryption for both modules before changing their shared key. The bundled vault migration handles legacy Passwords ciphertext formats. [Backup and key configuration](../README.md#configuration) · [OWASP secrets management](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)
4. **Verify changes before release.** Review changes to `package-lock.json`, run `npm audit`, build the app, and run its unit and integration tests. Use synthetic records for security checks and a database account scoped to the testing environment. [Project commands](../README.md#commands)
5. **Check the deployed application.** After release, verify HTTPS, sign-in and logout, production cookie and security headers, and that private API routes reject requests without a session. Check the frontend and API separately when hosted on different services. Hosting settings, live headers, and backup recovery require their own verification. [Deployment checks](render-deployment.md#6-final-checks)
