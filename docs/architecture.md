# ResearchOps architecture baseline

## Workspace boundaries

- `apps/web`: React + TypeScript interface built with Vite.
- `apps/api`: Express + TypeScript HTTP API.
- MongoDB/Mongoose persists accounts, organizations, memberships, sessions and tenant-scoped research projects, studies, protocols, milestones, dataset metadata, equipment inventory, equipment bookings, approval decisions, knowledge records, governance decisions and append-only research activity events.

## API conventions

- Version HTTP routes under `/api/v1`.
- Return structured JSON errors with stable machine-readable codes.
- Validate environment variables at process startup and untrusted request payloads at route boundaries.
- Apply Helmet, bounded 1 MiB JSON parsing, explicit credentialed CORS and disable the Express fingerprint header.
- Health endpoint confirms process liveness only; it does not check MongoDB readiness.
- See [API reference](API.md) for the current implemented routes, payloads and authorization contracts.

## Security and research data handling

- Passwords use scrypt with independent random salts.
- Access JWTs are short-lived HMAC-SHA256 tokens with strict claim validation; protected requests also check persisted session and active account state.
- Refresh tokens are opaque random values, stored as SHA-256 digests and rotated atomically.
- Refresh cookies are HttpOnly, SameSite=Strict and Secure in production.
- Membership is resolved server-side for every organization-scoped request; role gates are enforced by the API.
- Project/study links, dataset ownership, booking resources and governance decision references are checked against the active organization.
- Protocol authors and booking requesters cannot approve their own submissions.
- Use synthetic research data. Never commit participant information, unpublished research or credentials.

## Current limitations

No MFA/SSO, email verification, password reset, rate limiting, account lockout, invitations, key rotation, independent security review, participant-level data workflows, file upload/hosting, database readiness probe, cryptographically tamper-evident audit ledger or regulated records retention. Dataset classification is descriptive metadata and does not independently secure the referenced storage. Equipment booking creation and approval use MongoDB transactions to serialize competing reservations and atomically persist booking, approval and audit records; booking operations require a replica set or sharded MongoDB topology. Append-only API behavior is not a cryptographic immutability guarantee.
