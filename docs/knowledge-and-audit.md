# Research knowledge and audit

## Knowledge library

- `GET /api/v1/knowledge/organizations/:organizationId/knowledge` lists tenant-scoped records with pagination and optional `q`, `category`, `tag`, `projectId` and `studyId` filters.
- `POST /api/v1/knowledge/organizations/:organizationId/knowledge` creates a record with title, summary, body, category, tags, optional project/study links and HTTPS references.
- Records capture the authenticated author and creation timestamp. The API deliberately exposes no update or delete operation: corrections should be added as a new record with a clear title/context.
- A study link requires a project link, and both are verified against the resolved organization. Client-supplied organization IDs are selectors only and never establish access.
- Categories: methodology, finding, dataset note, equipment note, policy, meeting note and other. Tags are normalized to lowercase and de-duplicated.

## Governance decisions

- `GET /api/v1/knowledge/organizations/:organizationId/decisions` lists decisions with pagination and optional outcome, decision type, project and study filters.
- `POST /api/v1/knowledge/organizations/:organizationId/decisions` records a decision with an outcome, rationale, optional entity link, project/study context and HTTPS references.
- Only owners, admins and principal investigators may record governance decisions. Every decision captures the authenticated decision-maker and creation timestamp.
- Decision records are append-only through the API. Referenced entities are checked against the same organization before a decision is accepted.
- Outcomes: approved, rejected, deferred and recorded. Types: methodology, data access, resource allocation, protocol, publication, governance and other.

## Reporting and audit

- `GET /api/v1/knowledge/organizations/:organizationId/reports` returns organization-scoped knowledge totals by category, decisions by outcome/type, total audit events and new knowledge/decision counts for the last 30 days.
- Knowledge and decision creation append corresponding audit events with their own entity types and record identifiers.
- Audit and decision/knowledge reads require active organization membership. Audit history is append-only through the API; no edit/delete route is provided.
- The reporting endpoint is an operational summary, not a validated research-performance or compliance metric.

## Security and data boundaries

- All records are tenant-filtered using server-resolved membership. Project/study links and decision entity references are verified within that tenant.
- External references must use HTTPS. The platform stores reference metadata only; it does not fetch, proxy, upload or host linked files.
- Do not store participant-level data, protected health information, unpublished sensitive findings, credentials or regulated datasets. Use synthetic research data only.
- Append-only API behavior is not equivalent to cryptographic tamper evidence, legal records retention, electronic signatures or an independently audited compliance ledger.
- Knowledge search uses bounded, escaped substring matching over title, summary, content and tags. Pagination is capped at 100 records per request.
