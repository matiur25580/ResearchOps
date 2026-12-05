# ResearchOps architecture baseline

## Workspace boundaries

- `apps/web`: React + TypeScript interface built with Vite.
- `apps/api`: Express + TypeScript HTTP API.
- MongoDB is the intended persistence layer; Mongoose is installed for future domain persistence. No research-domain collections are claimed in this milestone.

## API conventions

- Version HTTP routes under `/api/v1`.
- Return structured JSON errors with stable machine-readable codes.
- Validate environment variables at process startup.
- Apply Helmet, a bounded JSON body parser and an explicit CORS origin.
- Keep health checks independent of MongoDB availability.

## Research data handling

- Use synthetic data in development and tests.
- Never commit participant information, unpublished research, credentials, or regulated datasets.
- Future dataset/evidence features should store controlled metadata and references, not arbitrary filesystem paths.
- Research protocol and approval history should be designed for traceability when those capabilities are implemented.

## Current limitations

This foundation does not yet provide authentication, organization tenancy, projects, studies, protocols, dataset registry, equipment booking, approvals, audit history, search, analytics, or production deployment configuration.
