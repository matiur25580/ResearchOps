# ResearchOps architecture baseline

## Workspace boundaries

- `apps/web`: React + TypeScript interface built with Vite.
- `apps/api`: Express + TypeScript HTTP API.
- MongoDB/Mongoose persists accounts, organizations, memberships, sessions and tenant-scoped research projects, studies, protocols, milestones, dataset metadata, equipment inventory, equipment bookings, approval decisions and append-only research activity events.

## API conventions

- Version HTTP routes under `/api/v1`.
- Return structured JSON errors with stable machine-readable codes.
- Validate environment variables at process startup.
- Apply Helmet, bounded JSON parsing and explicit credentialed CORS.
- Keep health checks independent of MongoDB availability.

## Security and research data handling

- Passwords use scrypt with independent random salts.
- Access JWTs are short-lived and signed with HMAC-SHA256; protected requests also check persisted session and active account state.
- Refresh tokens are opaque random values, stored as SHA-256 digests and rotated atomically.
- Refresh cookies are HttpOnly, SameSite=Strict and Secure in production.
- Membership is resolved server-side for every organization-scoped request.
- Use synthetic research data. Never commit participant information, unpublished research or credentials.

## Current limitations

No MFA/SSO, email verification, password reset, rate limiting, account lockout, invitations, key rotation, independent security review, dataset registry, equipment booking, research approvals beyond protocol review, full-text search or analytics.
