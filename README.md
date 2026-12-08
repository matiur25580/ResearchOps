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

The following 12 images are **illustrative dashboard mockups** arranged in a single vertical column. They are not screenshots of a running application, contain only synthetic sample indicators, and do not imply that every pictured workflow is implemented. Participant/cohort visuals are aggregate concepts only; no participant records are stored.

### 1. Research operations command center

![Illustrative ResearchOps research operations command center](docs/dashboard-illustrations/01-research-command-center.svg)

Executive oversight of active studies, protocol review queues, governance actions and upcoming research milestones.

### 2. Study and project registry

![Illustrative ResearchOps study and project registry](docs/dashboard-illustrations/02-study-registry.svg)

A portfolio view connecting projects, studies, ownership and lifecycle status across the organization.

### 3. Research question workspace

![Illustrative ResearchOps research question workspace](docs/dashboard-illustrations/03-research-questions.svg)

A structured workspace concept for research questions, hypotheses, linked studies and evidence coverage.

### 4. Protocol and methodology library

![Illustrative ResearchOps protocol and methodology library](docs/dashboard-illustrations/04-protocol-library.svg)

Version-aware protocol management with draft, review, approval and retirement context.

### 5. Participant and cohort overview

![Illustrative ResearchOps participant and cohort overview](docs/dashboard-illustrations/05-cohort-overview.svg)

A privacy-conscious cohort planning concept. It uses synthetic aggregate indicators only and does not represent participant records.

### 6. Recruitment pipeline tracker

![Illustrative ResearchOps recruitment pipeline tracker](docs/dashboard-illustrations/06-recruitment-pipeline.svg)

A recruitment operations concept showing plan readiness and review state without storing participant identities or contact details.

### 7. Data collection schedule

![Illustrative ResearchOps data collection schedule](docs/dashboard-illustrations/07-data-collection.svg)

A schedule view for planned data-collection windows, due dates and stewardship checkpoints.

### 8. Research task and milestone board

![Illustrative ResearchOps research task and milestone board](docs/dashboard-illustrations/08-milestone-board.svg)

A milestone board highlighting progress, blocked work, owners and upcoming deliverables.

### 9. Analysis and finding register

![Illustrative ResearchOps analysis and finding register](docs/dashboard-illustrations/09-analysis-findings.svg)

An analysis register concept for findings, review state and links to study context.

### 10. Ethics review and approvals

![Illustrative ResearchOps ethics review and approvals](docs/dashboard-illustrations/10-ethics-approvals.svg)

An ethics oversight dashboard concept for submission queues, reviewer decisions, approval validity and continuing-review dates.

### 11. Publication and dissemination planner

![Illustrative ResearchOps publication and dissemination planner](docs/dashboard-illustrations/11-publication-planner.svg)

A publication planning view for editorial readiness, review status and dissemination milestones.

### 12. Research audit and provenance

![Illustrative ResearchOps research audit and provenance](docs/dashboard-illustrations/12-audit-provenance.svg)

An attributable governance view for audit events, decisions and research provenance.

## Ethics review governance

ResearchOps now includes a protocol-linked ethics review workflow: draft submissions, submit/resubmit, independent reviewer assignment, approval/rejection/change requests, approval expiry and continuing-review dates, plus append-only event history. Reviewers must be active organization managers or principal investigators, and authors cannot decide their own submissions.

This feature tracks governance metadata; it is not an IRB/REC certification, e-signature service, legal determination or substitute for institutional review. Do not store participant identifiers, health information, consent forms or raw research data. See [API reference](docs/API.md) and [security baseline](docs/SECURITY.md).
