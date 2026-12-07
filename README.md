# ResearchOps

Enterprise research collaboration platform for coordinating projects, experiments, shared resources and institutional knowledge. It organizes study plans, protocols, dataset metadata, equipment bookings, milestones, approvals, searchable knowledge records and traceable decisions.

## Milestone roadmap

1. **Enterprise foundation** — typed MERN workspaces, validated API configuration, secure defaults, health checks, tests and CI.
2. **Identity and organization tenancy** — account registration/login, salted password hashing, short-lived access JWTs, rotating HttpOnly refresh sessions, organization provisioning, membership and role checks.
3. **Research workspace** — tenant-scoped projects, studies, versioned protocols, milestones, lifecycle transitions and append-only activity events.
4. **Shared resources** — tenant-scoped dataset metadata, equipment inventory, availability checks, booking requests and approval decisions.
5. **Research knowledge and audit** — append-only knowledge records, searchable organization library, attributable governance decisions, expanded audit event types and organization reporting.
6. **Ethics review governance** — protocol-linked ethics submissions, independent reviewer assignment, decision history, approval expiry and continuing-review tracking.

## API and security documentation

- [API reference](docs/API.md) — implemented route inventory, methods, payloads, roles, lifecycle rules, pagination and response/error contracts.
- [Security baseline](docs/SECURITY.md) — implemented safeguards, tenant/data boundaries and deployment limitations.
- [Security test matrix](docs/security-test-matrix.md) — P0/P1/P2 threat coverage and remaining integration-test requirements.
- [Architecture](docs/architecture.md), [identity and tenancy](docs/identity-and-tenancy.md), [research workspace](docs/research-workspace.md), [shared resources](docs/shared-resources.md), and [knowledge and audit](docs/knowledge-and-audit.md).

Capabilities are represented as implemented only when delivered and validated.

## Local development

Requirements: Node.js 22+ and MongoDB. Copy `.env.example` to `.env`, set a unique `JWT_SECRET` (32+ characters), then run `npm install` and `npm run dev`.

The API listens on port 4000 and the Vite web app on port 5173 by default. Run `npm run typecheck`, `npm test` and `npm run build` for validation.

Use synthetic research data only. Do not commit credentials, participant information, unpublished research or regulated datasets.

---

## Enterprise project guide

### Product positioning
Research operations teams coordinate studies, protocols, cohorts, recruitment, data-collection schedules, analysis records, ethics review and dissemination.

### Capability map
- Research operations command center
- Study and project registry
- Research question workspace
- Protocol and methodology library
- Participant and cohort overview
- Recruitment pipeline tracker
- Data collection schedule
- Research task and milestone board
- Analysis and finding register
- Ethics review and approvals
- Publication and dissemination planner
- Research audit and provenance

### Architecture and engineering approach
Build on the repository's existing React, TypeScript, Express and MongoDB/Mongoose foundation. Keep domain rules and authorization in the API, validate untrusted input at boundaries, and preserve tenant scope and auditable workflow decisions where implemented.

### Security and operational guidance
- Keep production secrets outside source control; use managed secret injection and HTTPS.
- Apply least privilege, bounded pagination, validated lifecycle transitions and server-side authorization.
- Treat the frontend as a user-experience layer, not a security boundary.
- The feature and integration boundaries documented in the milestone notes remain authoritative.

### Quality gates
Run the repository's documented typecheck, test, lint/format and build commands before release. Verify CI against the exact commit being reviewed.

### Industry-aligned roadmap candidates
Potential future investments include SSO/MFA, lifecycle-based provisioning, event-driven integrations with retry/idempotency contracts, richer observability and service objectives, accessibility verification, retention controls, recovery exercises and threat-model review. These are candidates, not claims of delivered functionality.

## Illustrative dashboard gallery
The 12 dashboard concepts below are arranged in a **single vertical column**. All records, counts and chart values are fictional sample data. These are illustrative mockups, not captured product screenshots, live metrics or proof that every pictured workflow is implemented.

![ResearchOps — 12 illustrative dashboard concepts](docs/assets/dashboard-gallery.svg)

1. **Research operations command center** — A concept view showing the workflow context, operational signals and review priorities for research operations command center.
2. **Study and project registry** — A concept view showing the workflow context, operational signals and review priorities for study and project registry.
3. **Research question workspace** — A concept view showing the workflow context, operational signals and review priorities for research question workspace.
4. **Protocol and methodology library** — A concept view showing the workflow context, operational signals and review priorities for protocol and methodology library.
5. **Participant and cohort overview** — A concept view showing the workflow context, operational signals and review priorities for participant and cohort overview.
6. **Recruitment pipeline tracker** — A concept view showing the workflow context, operational signals and review priorities for recruitment pipeline tracker.
7. **Data collection schedule** — A concept view showing the workflow context, operational signals and review priorities for data collection schedule.
8. **Research task and milestone board** — A concept view showing the workflow context, operational signals and review priorities for research task and milestone board.
9. **Analysis and finding register** — A concept view showing the workflow context, operational signals and review priorities for analysis and finding register.
10. **Ethics review and approvals** — A concept view showing the workflow context, operational signals and review priorities for ethics review and approvals.
11. **Publication and dissemination planner** — A concept view showing the workflow context, operational signals and review priorities for publication and dissemination planner.
12. **Research audit and provenance** — A concept view showing the workflow context, operational signals and review priorities for research audit and provenance.
