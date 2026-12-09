<!--
Sync Impact Report
Version change: placeholder template -> 1.0.0 (initial constitution)
Modified principles:
- PRINCIPLE_1_NAME -> I. Authentication and Privacy by Design
- PRINCIPLE_2_NAME -> II. Invoice and Financial Data Integrity
- PRINCIPLE_3_NAME -> III. Server-First, Typed Architecture
- PRINCIPLE_4_NAME -> IV. Accessible and Responsive Experience
- PRINCIPLE_5_NAME -> V. Verified Changes and Simplicity
Added sections: Technology and Security Constraints; Development Workflow and Quality Gates
Removed sections: none
Follow-up TODO: confirm the original ratification date with project owners
-->

# AI Client Invoice Constitution

## Core Principles

### I. Authentication and Privacy by Design
Every protected page and server-side operation MUST verify the authenticated
user and authorize access before returning or changing private data. Authentication
MUST use the configured Auth0 integration. Secrets, tokens, and private user data
MUST NOT be exposed to browser code, committed to source control, or written to
logs.

### II. Invoice and Financial Data Integrity
Invoice features MUST validate untrusted input at the server boundary and
preserve the meaning of submitted financial data. Monetary values MUST use
precision-safe representations and an explicit currency; calculations MUST NOT
rely on binary floating-point arithmetic. AI-generated or extracted invoice
values MUST be treated as untrusted until validated or confirmed by the user.

### III. Server-First, Typed Architecture
New functionality MUST follow the existing Next.js App Router, React, and
strict TypeScript patterns. Server Components and server-side operations MUST
be the default; Client Components MUST be limited to browser-dependent or
interactive behavior. UI, business rules, and data access MUST remain separated
where doing so improves clarity and testability. Avoid `any`, unnecessary
dependencies, and abstractions without a demonstrated need.

### IV. Accessible and Responsive Experience
User-facing features MUST provide semantic structure, keyboard-operable
controls, visible focus states, and clear accessible names. Layouts MUST remain
usable on supported small and large screens. Authentication and invoice
workflows MUST communicate their state and errors clearly without exposing
sensitive information.

### V. Verified Changes and Simplicity
Changes that introduce or alter behavior MUST include appropriate automated
tests at the relevant level. Tests MUST cover important success paths and
meaningful failure or authorization cases. Every change MUST be checked with
the applicable project quality gates: `npm run lint`, `npm run typecheck`, and
`npm run build`; any unavailable or failing check MUST be reported explicitly.
Prefer the smallest implementation that satisfies approved requirements.

## Technology and Security Constraints

The current application uses Next.js App Router, React, TypeScript, and Auth0.
Changes MUST fit the existing stack unless a technology change is explicitly
approved and its trade-offs are documented. Do not assume that Tailwind CSS,
PostgreSQL, WebSockets, invoice persistence, or AI processing are already
present.

Environment-specific credentials MUST be supplied through local or deployment
configuration and MUST NOT be committed. Server-side code MUST validate
requests and enforce authorization independently of client-side navigation or
visibility. Any future invoice data access MUST be scoped to the authorized
user or account.

## Development Workflow and Quality Gates

Before implementation, contributors MUST inspect the relevant code and
requirements, identify affected user flows and security boundaries, and follow
the approved Spec Kit specification, plan, and tasks when those artifacts exist.
Feature work MUST satisfy its acceptance criteria, preserve unrelated behavior,
and include the tests and quality checks required by this constitution.

Pull requests and implementation reviews MUST identify relevant security,
financial-correctness, accessibility, and data-integrity implications. Any
exception to a principle MUST be justified in the change description and
approved by the project maintainers.

## Governance

This constitution governs project-wide engineering decisions and MUST inform
Spec Kit specifications, plans, implementation, and reviews. Amendments MUST
include their rationale and impact, be reviewed by project maintainers, and
update the version and amendment date. Versioning follows semantic rules:
MAJOR for incompatible principle or governance changes, MINOR for new or
materially expanded principles, and PATCH for clarifications that do not change
intent. Contributors and reviewers MUST verify compliance; exceptions require
explicit justification and approval.

**Version**: 1.0.0 | **Ratified**: TODO(RATIFICATION_DATE): confirm with project owners | **Last Amended**: 2026-12-08
