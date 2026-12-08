# Security baseline — ResearchOps

## Implemented controls

- Helmet security headers, explicit credentialed CORS origin, Express fingerprint disabled and JSON body parser capped at 1 MiB.
- Startup environment validation and Zod validation for account, project, study, protocol, milestone, dataset, equipment, booking, knowledge and governance decision inputs.
- Scrypt password hashes with independent random salts and normalized unique email identity.
- Short-lived HMAC-SHA256 access JWTs with canonical signature validation and strict claim type, issued-at and expiry checks.
- Protected routes verify a non-revoked, unexpired persisted session and active account.
- Opaque random refresh tokens are stored only as SHA-256 digests and atomically rotated; logout and logout-all revoke sessions.
- Refresh cookie is HttpOnly, SameSite=Strict, scoped to auth paths and Secure in production.
- Server-resolved active membership for all organization routes; tenant filters derive from membership rather than request body.
- Role checks separate research management, data stewardship, resource approval and governance decisions.
- Same-organization validation for project/study links, resource ownership and decision entity references.
- Protocol authors and booking requesters cannot approve their own submissions.
- Equipment booking creation and approval use MongoDB transactions with an equipment revision write, overlap recheck, and atomic booking/approval/audit persistence; transient write conflicts are retried by the MongoDB driver.
- HTTPS-only dataset storage references and knowledge references; no file upload, download, proxy or remote fetch.
- Bounded pagination, field sizes, tag/reference arrays, booking date ranges and JSON request size.
- Append-only API routes for knowledge records, governance decisions, ethics submission events, booking approval history and research audit events.
- Ethics review submissions are tenant-scoped and linked to same-organization project/study/protocol records; protocol version is snapshotted. Authors may amend drafts or requested changes only; each amendment is recorded in the review event history. Review authors cannot approve their own submissions; assigned reviewer must be a different active manager/PI. Approval expiry and optional continuing-review dates are validated.

## Limitations and deployment requirements

- No MFA/SSO, email verification, password reset, rate limiting, account lockout, invitations, dedicated ethics committee role/quorum, managed key rotation, refresh-token family replay detection or independent penetration test.
- Organization provisioning uses compensating cleanup rather than a cross-document transaction.
- Booking create/decision routes require MongoDB transaction support (replica set or sharded cluster); standalone MongoDB can serve other API routes but returns `503 BOOKING_TRANSACTIONS_REQUIRED` for these booking operations. Deployment and local development must configure a transaction-capable topology.
- Audit and governance/approval records are append-only by API convention, not cryptographically tamper-evident, legally retained or independently audited.
- Dataset classification is descriptive metadata, not complete attribute-based access control. Secure the referenced storage independently.
- Health endpoint verifies process liveness only, not database readiness.
- SameSite=Strict refresh cookie assumes same-site web/API topology. Cross-site deployments require explicit CSRF and cookie review.
- Configure a unique high-entropy `JWT_SECRET` (32+ characters), HTTPS, restricted MongoDB access, managed secrets, backups, monitoring and retention controls before production.
- Do not store participant-level data, PHI, unpublished sensitive findings, credentials or regulated research data until the deployment is independently reviewed.

A passing CI suite is regression evidence, not a penetration test, privacy assessment or production security certification.

## Ethics and participant-data boundary

Ethics review records contain workflow metadata and decision rationale only. The product does not store participant-level records, consent forms, health data, protocol attachments, e-signatures or regulator submissions. Approval status is a tracking aid and must not be represented as an institutional ethics approval without the external governance process.
