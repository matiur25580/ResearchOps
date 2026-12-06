# Research workspace

## Organization-scoped API

All routes require a valid access token, an active persisted session, and active membership in the organization identified in the route. The organization ID is a selector; every query filters by the server-resolved organization ID. Cross-organization resource IDs return a not-found response.

- `GET/POST /api/v1/research/organizations/:organizationId/projects`
- `GET/PATCH /api/v1/research/organizations/:organizationId/projects/:projectId`
- `PATCH /projects/:projectId/status`
- `GET/POST /projects/:projectId/studies`; `PATCH /studies/:studyId`; `PATCH /studies/:studyId/status`
- `GET/POST /studies/:studyId/protocols`; `PATCH /protocols/:protocolId`; `PATCH /protocols/:protocolId/status`
- `GET/POST /projects/:projectId/milestones`; `PATCH /milestones/:milestoneId/status`
- `GET /organizations/:organizationId/audit-events`

List endpoints use bounded pagination (`page`, `limit`; maximum limit 100). Project codes are unique within an organization; study codes are unique within a project; protocol versions are unique within a study.

## Role policy

- Owner, admin and principal investigator: create/update projects and administer project/study lifecycle; review, approve and retire protocols.
- Researcher: create and update studies, draft protocols and milestones; submit protocols for review; advance milestone status.
- Data steward and viewer: read-only access to research workspace resources.
- A protocol author cannot approve their own protocol.

## Lifecycle rules

- Project: draft → active → on_hold → active; active/on_hold may complete or archive; completed may archive.
- Study: draft → planned → active → paused/ completed; paused may resume or complete; completed may archive.
- Protocol: draft → in_review → approved → retired; reviewers may return an in-review protocol to draft.
- Milestone: planned → in_progress → blocked/completed; blocked may resume; completed/cancelled are terminal.

Invalid transitions return HTTP 409. Research audit events are append-only records created for entity creation, metadata updates and lifecycle changes.

## Data handling

No participant-level data, clinical records, unpublished datasets or evidence files are stored by this milestone. Use synthetic project metadata. Audit events are not a substitute for a regulated, tamper-evident audit service.
