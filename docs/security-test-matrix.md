# Security test matrix — ResearchOps

This matrix distinguishes implemented controls from coverage still requiring database-backed integration or operational testing.

| Priority | Threat / control | Current assurance | Required regression coverage |
|---|---|---|---|
| P0 | Unauthenticated access | API foundation test checks knowledge route | Exercise every auth, research workspace, resource, booking, knowledge and decision/report route over HTTP without credentials |
| P0 | Cross-tenant object access | Server-resolved membership and organization filters across handlers | Two-organization integration tests for project/study/protocol/milestone, datasets, equipment, bookings, knowledge, decisions, audit and reports |
| P0 | Role escalation | Middleware role gates and owner/admin membership rules | Full role matrix across project lifecycle, data steward, resource booking/approval and governance decisions |
| P0 | JWT forgery and malformed claims | Token unit tests and strict canonical signature/claim parsing | Test malformed segments/JSON, wrong algorithm/type, invalid signature, non-string sub/sid, nonnumeric/future iat, expired exp and exp<=iat |
| P0 | Self-approval | Protocol author and booking requester checks | Database-backed protocol and booking self-approval tests, including concurrent decisions |
| P1 | Booking race / double allocation | MongoDB transactions serialize create/approval through an equipment revision write; overlap, booking, approval and audit writes commit atomically | Concurrent booking creation and approval integration tests against a replica set; verify standalone topology returns 503 |
| P1 | Session rotation and revocation | Digest-only refresh storage, conditional rotation, logout/logout-all | Concurrent refresh/replay, expiry, disabled user and logout-all integration tests with isolated MongoDB |
| P1 | Unsafe research file references | HTTPS-only references; application does not fetch or upload files | Test non-HTTPS URLs, oversized references and SSRF-safe invariant that server never dereferences user URLs |
| P1 | Data classification misuse | Dataset classification field and role gates | Verify classification does not imply storage access; test external storage authorization separately |
| P1 | Audit history integrity | Append-only API routes and organization filters | Failure-path audit consistency tests; assess transactional coupling, retention and tamper evidence |
| P1 | Resource exhaustion | 1 MiB JSON cap, bounded pagination, field/array bounds | Boundary/fuzz tests and rate limiting for auth, search and booking endpoints |
| P2 | Browser/session hardening | Helmet, explicit CORS, HttpOnly SameSite=Strict cookie, Secure in production | Validate deployed CSP, cookie topology, CSRF posture and headers |
| P2 | Operational resilience | CI typecheck, tests, build; process health | Database readiness, dependency audit gate, backup/restore, alerting, incident and retention exercises |

## CI validation

- `npm run typecheck`
- `npm test`
- `npm run build`

Tenant-isolation, role-matrix, session lifecycle, booking race and audit-consistency claims require isolated MongoDB integration tests. HTTP unauthenticated checks do not establish those properties.
