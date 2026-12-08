# ResearchOps API reference — Milestones 1–5

Base URL: `/api/v1`. JSON request bodies and responses are used unless stated otherwise. All organization-scoped routes require `Authorization: Bearer <access-token>` and an active persisted session plus active organization membership. The organization ID in the URL is a selector only; authorization and every tenant query use the membership resolved by the API.

## Health

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | `/health` | Public | Returns `status: "ok"`, service `researchops-api` and ISO timestamp. Process liveness only; it does not check MongoDB readiness. |

## Identity and organization administration

| Method | Path | Access | Body / response |
|---|---|---|---|
| POST | `/auth/register` | Public | `name,email,password,organizationName`; creates account, organization, owner membership and session; returns access token, user and organization |
| POST | `/auth/login` | Public | `email,password`; returns access token, user and refresh cookie |
| POST | `/auth/refresh` | Refresh cookie | Rotates `researchops_refresh` and returns new access token |
| POST | `/auth/logout` | Public/idempotent | Revokes presented refresh session when present, clears cookie; 204 |
| POST | `/auth/logout-all` | Authenticated | Revokes all active sessions for current account; 204 |
| GET | `/auth/me` | Authenticated | Current user and active organization memberships |
| POST | `/auth/organizations` | Authenticated | `{ name }`; creates organization and owner membership |
| GET | `/auth/organizations/:organizationId/members` | Active member | Lists active members and roles |
| PATCH | `/auth/organizations/:organizationId/members/:userId/role` | Owner/admin | `{ role }`; role is admin, principal_investigator, researcher, data_steward or viewer. Owner cannot be changed; admin cannot grant admin |

Account registration/login require a valid email and 12–128 character password. Emails are normalized lowercase. Passwords use scrypt with independent random salts. Access JWTs are short-lived HMAC-SHA256 tokens with strict signature and claim validation. Protected requests also verify persisted non-revoked/unexpired session and active account. Refresh tokens are opaque random values stored only as SHA-256 digests and rotated using a conditional atomic update. Refresh cookie is HttpOnly, SameSite=Strict, scoped to `/api/v1/auth`, and Secure in production.

## Roles

| Role | Workspace | Dataset registry | Equipment and bookings | Knowledge / decisions |
|---|---|---|---|---|
| owner, admin, principal_investigator | Project/study/protocol lifecycle administration | Create/update/status | Manage equipment; approve/reject bookings | Create knowledge; record decisions |
| researcher | Create/update studies, draft protocols, milestones; submit protocols; milestone status | Create metadata/request bookings | Create bookings; read lists | Create knowledge; read decisions/reports |
| data_steward | Read-only workspace | Create/update/status datasets | Create bookings; read lists | Create knowledge; read decisions/reports |
| viewer | Read-only | Read-only | Read-only | Read-only |

Owner/admin membership role management is additionally controlled by the identity routes. Protocol authors cannot approve their own protocol. Booking requesters cannot approve/reject their own booking.

## Research projects, studies, protocols and milestones

All paths below are prefixed by `/research`.

| Method | Path | Access | Contract |
|---|---|---|---|
| GET | `/organizations/:organizationId/projects?page=&limit=&status=` | Member | Paginated projects; page defaults 1, limit defaults 20 and caps at 100 |
| POST | `/organizations/:organizationId/projects` | Owner/admin/PI | `name,code`; optional `description,ownerId`; code unique per organization |
| GET | `/organizations/:organizationId/projects/:projectId` | Member | Tenant-scoped project detail |
| PATCH | `/organizations/:organizationId/projects/:projectId` | Owner/admin/PI | Partial `name,description,ownerId` |
| PATCH | `/organizations/:organizationId/projects/:projectId/status` | Owner/admin/PI | `{ status }`; validated project lifecycle |
| GET | `/organizations/:organizationId/projects/:projectId/studies` | Member | Paginated studies within project |
| POST | `/organizations/:organizationId/projects/:projectId/studies` | Owner/admin/PI/researcher | `title,code`; optional `objective,studyType,leadId,startDate,endDate`; end cannot precede start |
| PATCH | `/organizations/:organizationId/studies/:studyId` | Owner/admin/PI/researcher | Partial title/objective/type/lead/dates |
| PATCH | `/organizations/:organizationId/studies/:studyId/status` | Owner/admin/PI | `{ status }`; validated study lifecycle |
| GET | `/organizations/:organizationId/studies/:studyId/protocols` | Member | Lists protocol versions |
| POST | `/organizations/:organizationId/studies/:studyId/protocols` | Owner/admin/PI/researcher | `title`; optional `summary,version` (default 1, range 1–999) |
| PATCH | `/organizations/:organizationId/protocols/:protocolId` | Owner/admin/PI/researcher | Partial title/summary; draft only |
| PATCH | `/organizations/:organizationId/protocols/:protocolId/status` | Member, with reviewer checks | `{ status }`; draft → in_review → approved → retired; reviewer can return in_review to draft |
| GET | `/organizations/:organizationId/projects/:projectId/milestones` | Member | Paginated project milestones |
| POST | `/organizations/:organizationId/projects/:projectId/milestones` | Owner/admin/PI/researcher | `title`; optional `description,studyId,dueDate,assigneeId` |
| PATCH | `/organizations/:organizationId/milestones/:milestoneId/status` | Owner/admin/PI/researcher | `{ status }`; planned → in_progress → blocked/completed; blocked can resume; completed/cancelled terminal |
| GET | `/organizations/:organizationId/audit-events?page=&limit=` | Member | Paginated tenant activity history |

Project name 2–160 chars, code 2–32 alphanumeric/hyphen. Study title 2–180 chars, code 2–32; types: observational, experimental, clinical, computational, qualitative or other. Protocol title max 180, summary max 5,000. Milestone title max 180, description max 3,000. Invalid lifecycle transitions return 409. Project, study, protocol and milestone codes/versions have organization-scoped uniqueness where applicable.

## Dataset metadata registry

| Method | Path | Access | Contract |
|---|---|---|---|
| GET | `/research/organizations/:organizationId/datasets?page=&limit=&classification=&status=` | Member | Tenant-scoped paginated dataset metadata |
| POST | `/research/organizations/:organizationId/datasets` | Owner/admin/PI/researcher/data_steward | `title,format`; optional `description,classification,recordCount,sizeBytes,storageReference,ownerId` |
| PATCH | `/research/organizations/:organizationId/datasets/:datasetId` | Owner/admin/PI/data_steward | Partial metadata update; archived records cannot be edited |
| PATCH | `/research/organizations/:organizationId/datasets/:datasetId/status` | Owner/admin/PI/data_steward | `{ status }`; draft → available → archived; archived terminal |

Classification: public, internal, confidential or restricted. Storage reference, if provided, must be HTTPS. Record count and size are non-negative integers. Storage reference is metadata only: this API does not upload, download, fetch or proxy dataset files.

## Equipment inventory and bookings

| Method | Path | Access | Contract |
|---|---|---|---|
| GET | `/research/organizations/:organizationId/equipment?page=&limit=&status=` | Member | Tenant-scoped equipment list |
| POST | `/research/organizations/:organizationId/equipment` | Owner/admin/PI | `name,assetCode,category`; optional `description,location`; asset code unique per organization |
| PATCH | `/research/organizations/:organizationId/equipment/:equipmentId` | Owner/admin/PI | Partial name/category/description/location; retired equipment cannot be edited |
| PATCH | `/research/organizations/:organizationId/equipment/:equipmentId/status` | Owner/admin/PI | `{ status }`; available, maintenance or retired |
| GET | `/research/organizations/:organizationId/equipment/:equipmentId/availability?from=&to=` | Member | Approved reservations overlapping requested ISO date range |
| GET | `/research/organizations/:organizationId/bookings?page=&limit=&status=` | Member | Paginated bookings with equipment/requester summary |
| POST | `/research/organizations/:organizationId/bookings` | Owner/admin/PI/researcher/data_steward | `equipmentId,startAt,endAt,purpose`; future interval, end after start, purpose 10–2,000 chars |
| PATCH | `/research/organizations/:organizationId/bookings/:bookingId/decision` | Owner/admin/PI | `decision: approved|rejected`; optional reason max 1,000; requester cannot decide own booking |
| PATCH | `/research/organizations/:organizationId/bookings/:bookingId/cancel` | Requester or manager | Cancels pending booking; approved booking only before its start |
| GET | `/research/organizations/:organizationId/bookings/:bookingId/approvals` | Member | Append-only approval/rejection history |

Pending or approved overlapping bookings are rejected. Booking creation and approval run as MongoDB transactions: each operation increments the equipment booking revision inside the transaction, rechecks the overlap predicate, and commits the booking state plus its approval/audit records atomically. Concurrent transactions contend on the same equipment document; MongoDB retries transient transaction conflicts, after which the overlap check observes the committed reservation. Transaction capability is required for booking create/decision routes; standalone MongoDB returns `503 BOOKING_TRANSACTIONS_REQUIRED`. Configure a replica set or sharded cluster. Stale or overlapping decisions return 409.

## Knowledge library, governance decisions and reporting

All paths below are prefixed by `/knowledge`.

| Method | Path | Access | Contract |
|---|---|---|---|
| GET | `/organizations/:organizationId/knowledge?page=&limit=&q=&category=&tag=&projectId=&studyId=` | Member | Paginated tenant knowledge records; bounded escaped substring search |
| POST | `/organizations/:organizationId/knowledge` | Owner/admin/PI/researcher/data_steward | `title,summary,content,category`; optional `tags,projectId,studyId,references` |
| GET | `/organizations/:organizationId/decisions?page=&limit=&outcome=&decisionType=&projectId=&studyId=` | Member | Paginated tenant governance decisions |
| POST | `/organizations/:organizationId/decisions` | Owner/admin/PI | `title,decisionType,outcome,rationale`; optional paired `entityType,entityId`, project/study links and HTTPS references |
| GET | `/organizations/:organizationId/reports` | Member | Totals by knowledge category, decision outcome/type, audit events and last-30-day additions |

Knowledge categories: methodology, finding, dataset_note, equipment_note, policy, meeting_note, other. Title 3–180 chars, summary 10–2,000, content 20–20,000, up to 20 tags (max 40 chars each) and 20 HTTPS references. Study links require a project link; both must belong to the organization and the study must belong to that project. Knowledge records are append-only through the API: no update/delete route exists.

Decision types: methodology, data_access, resource_allocation, protocol, publication, governance, other. Outcomes: approved, rejected, deferred, recorded. Rationale 10–4,000 chars. Entity type and ID must be supplied together and the referenced entity must belong to the organization. Decisions are append-only through the API.


## Ethics review governance

All paths below are prefixed by `/ethics`.

| Method | Path | Access | Contract |
|---|---|---|---|
| GET | `/organizations/:organizationId/reviews?page=&limit=&status=&reviewType=&studyId=` | Member | Paginated tenant-scoped ethics submission register |
| POST | `/organizations/:organizationId/reviews` | Owner/admin/PI/researcher | Create a draft linked to a project, study and non-retired protocol version |
| PATCH | `/organizations/:organizationId/reviews/:reviewId` | Submission author | Amend title, summary, risk, consent or data-protection metadata while draft or changes requested |
| POST | `/organizations/:organizationId/reviews/:reviewId/submit` | Submitter or manager | Submit draft or resubmitted changes for independent review |
| PATCH | `/organizations/:organizationId/reviews/:reviewId/assign` | Owner/admin/PI | Assign an active owner/admin/PI reviewer who is not the submission author |
| POST | `/organizations/:organizationId/reviews/:reviewId/decision` | Owner/admin/PI; assigned reviewer when assigned | Approve, reject or request changes with a reason; approval requires future expiry and optional continuing-review date |
| POST | `/organizations/:organizationId/reviews/:reviewId/close` | Owner/admin/PI | Close an approved or rejected review |
| GET | `/organizations/:organizationId/reviews/:reviewId/events` | Member | Append-only submission, assignment and decision history |

Submission metadata includes a tenant-unique code, review type, protocol version snapshot, risk classification, consent flag and data-protection assessment state. Lifecycle: draft → submitted → under_review → approved/rejected/changes_requested; requested changes may be resubmitted; approved or rejected records may be closed. Authors cannot assign themselves or decide their own submission. The current reviewer policy uses existing organization owner/admin/principal-investigator roles; a dedicated ethics-committee role and committee quorum are not implemented.

The workflow stores administrative metadata only. It is not an IRB/REC certification, e-signature service, legal determination or substitute for institutional review. Do not submit participant identifiers, health information, consent forms, raw study data or confidential protocol attachments.

## Common response and error behavior

- Paginated lists return `{ items, page, limit, total, pages }` (member listing, reports and specialized endpoints have their documented shapes).
- Auth failures return 401 with `UNAUTHENTICATED` or `SESSION_INVALID`; missing tenant/resource returns 404; role denial returns 403; validation failures return 400 with `VALIDATION_ERROR`; lifecycle/booking conflicts return 409.
- JSON body limit is 1 MiB. Pagination defaults to page 1 / limit 20 and caps limit at 100.
- Unknown routes return `404 { error: { code: "NOT_FOUND", message } }`.

## Data and security boundaries

No participant-level data, protected health information, clinical records, unpublished sensitive findings, dataset file hosting, file upload, regulated records retention, electronic signatures, cryptographic audit ledger or external storage proxy is implemented. Dataset classification is descriptive metadata, not a full attribute-based access-control policy. Audit and approval histories are append-only through application routes but not cryptographically tamper-evident. Use synthetic research data only.
