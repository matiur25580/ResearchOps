# ResearchOps

Enterprise research collaboration platform for coordinating projects, experiments and shared resources. It is designed to organize study plans, protocols, dataset metadata, equipment bookings, milestones, approvals and institutional knowledge.

## Milestone roadmap

1. **Enterprise foundation** — typed MERN workspaces, validated API configuration, secure defaults, health checks, tests and CI.
2. **Identity and organization tenancy** — planned: account sessions, organization membership, role-based access and tenant isolation.
3. **Research workspace** — planned: projects, studies, protocols, milestones and validated lifecycle transitions.
4. **Shared resources** — planned: dataset metadata, equipment availability and approval workflows.
5. **Research knowledge and audit** — planned: traceable decisions, searchable records and operational reporting.

Capabilities are represented as implemented only after delivery and validation.

## Local development

Requirements: Node.js 22+ and MongoDB. Copy `.env.example` to `.env`, then run:

```bash
npm install
npm run dev
```

The API listens on port 4000 and the Vite web app on port 5173 by default. Run `npm run typecheck`, `npm test` and `npm run build` for validation.

Use synthetic research data only. Do not commit credentials, participant information, unpublished research or regulated datasets.
