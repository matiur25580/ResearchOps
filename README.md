# ResearchOps

Enterprise research collaboration platform for coordinating projects, experiments, shared resources and institutional knowledge. It organizes study plans, protocols, dataset metadata, equipment bookings, milestones, approvals, searchable knowledge records and traceable decisions.

## Milestone roadmap

1. **Enterprise foundation** — typed MERN workspaces, validated API configuration, secure defaults, health checks, tests and CI.
2. **Identity and organization tenancy** — account registration/login, salted password hashing, short-lived access JWTs, rotating HttpOnly refresh sessions, organization provisioning, membership and role checks.
3. **Research workspace** — tenant-scoped projects, studies, versioned protocols, milestones, lifecycle transitions and append-only activity events.
4. **Shared resources** — tenant-scoped dataset metadata, equipment inventory, availability checks, booking requests and approval decisions.
5. **Research knowledge and audit** — delivered: append-only knowledge records, searchable organization library, attributable governance decisions, expanded audit event types and organization reporting.

See [identity and tenancy design](docs/identity-and-tenancy.md), [shared resources](docs/shared-resources.md) and [knowledge and audit](docs/knowledge-and-audit.md). Capabilities are represented as implemented only after delivery and validation.

## Local development

Requirements: Node.js 22+ and MongoDB. Copy `.env.example` to `.env`, set a unique `JWT_SECRET` (32+ characters), then run `npm install` and `npm run dev`.

The API listens on port 4000 and the Vite web app on port 5173 by default. Run `npm run typecheck`, `npm test` and `npm run build` for validation.

Use synthetic research data only. Do not commit credentials, participant information, unpublished research or regulated datasets.
