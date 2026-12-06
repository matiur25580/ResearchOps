# Shared resources and approvals

## Dataset metadata registry

- Datasets are organization-scoped metadata records with title, description, classification, format, record count, size and an optional HTTPS storage reference.
- Classifications: public, internal, confidential and restricted.
- Owners must be active members of the same organization.
- Dataset metadata can be moved between draft, available and archived; archived records are terminal.
- This milestone does not upload, download or proxy dataset files. A storage reference is metadata only and must point to an independently secured storage service.

## Equipment inventory and availability

- Equipment asset codes are unique within an organization.
- Equipment has a category, description, location and availability state (available, maintenance or retired).
- Retired equipment cannot be edited or booked. Equipment with future approved bookings cannot be moved into maintenance or retired.
- Availability queries return approved reservations overlapping a requested time range.

## Booking and approval lifecycle

- Active organization contributors can request a future equipment time window with a purpose.
- Overlapping pending or approved requests are rejected at booking creation.
- Only an owner, admin or principal investigator can approve/reject a pending booking.
- A requester cannot approve or reject their own request.
- Approval re-checks equipment status, time window and approved-booking conflicts. An equipment booking revision is atomically incremented to serialize concurrent approval attempts; a stale approval receives HTTP 409 and must be retried after refresh.
- The requester or a manager can cancel a pending request; an approved booking can be cancelled only before its start time.
- Every approval/rejection is recorded in a separate append-only ResourceApproval document. Creation and state changes are also written to the research audit stream.

## Role policy

- Owner, admin and principal investigator: manage equipment and approve/reject bookings.
- Owner, admin, principal investigator, researcher and data steward: register dataset metadata and request equipment.
- Data steward, researcher and viewer access to equipment/dataset lists is read-only unless otherwise granted above.
- All reads and writes are tenant-filtered by server-resolved organization membership. Cross-tenant resource IDs are not accepted.

## Data and operational limitations

- Do not upload participant data, clinical records, unpublished datasets or regulated files through this application. No file upload or storage integration is implemented.
- Dataset classification is descriptive metadata in this milestone, not a complete attribute-based access-control enforcement layer. Secure the underlying storage separately.
- Booking revision checks serialize approval attempts, but booking creation is not a multi-document transaction. Reconcile duplicate pending requests if concurrent creation races occur.
- Resource approval records are append-only through the API but are not a cryptographically tamper-evident compliance ledger.
