# Implementation Plan: Chat Platform

**Branch**: `feat/fz/use-lang-graph` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

## Summary

Turn the existing authenticated dashboard into an ephemeral, responsive chat.
Keep the browser UI separate from service access: a Next.js Route Handler will
validate chat requests, obtain an Auth0 API access token server-side, and proxy
them to the existing `POST /v1/ask` service. Extend that service to resolve
tenant access from the verified Auth0 subject and to use up to 20 completed
prior messages as follow-up context.

## Technical Context

**Language/Version**: TypeScript 5.8 with strict mode; Python 3.12+ for the existing AI service

**Primary Dependencies**: Next.js 15 App Router, React 19, Auth0 Next.js SDK 4.33, FastAPI

**Storage**: Active chat transcript in browser memory only; AI service PostgreSQL stores tenant membership

**Testing**: Add focused Vitest/React Testing Library tests for chat behavior and the proxy route; run `npm run lint`, `npm run typecheck`, and `npm run build`. Validate Auth0 and service integration in a configured browser environment.

**Target Platform**: Node.js 20+ web application and the existing Python AI service

**Project Type**: Existing client web application integrated with an existing backend service

**Performance Goals**: Show pending state within one second of submission and render an answer or error within one second of receiving the service response.

**Constraints**: Keep credentials server-side; never accept tenant identity from the browser; validate 3–2,000 character questions; send no more than 20 completed prior messages; preserve service idempotency; do not persist chat transcripts.

**Scale/Scope**: One active, in-memory conversation per page session; no saved chats or conversation database.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Authentication and privacy**: Pass. The dashboard and proxy are server-protected; Auth0 access tokens and tenant identifiers remain server-side.
- **Invoice and financial data integrity**: Pass. Tenant authorization is enforced by the AI service, and existing service idempotency is preserved for retried submissions.
- **Server-first, typed architecture**: Pass. Server Components remain the default; a Client Component is limited to the interactive transcript and composer. Request and response shapes are explicitly validated.
- **Accessible and responsive experience**: Pass. The chat preserves keyboard operation, visible focus, semantic controls, and responsive layout requirements.
- **Verified changes and simplicity**: Pass with focused automated tests and existing lint, typecheck, and build checks. No chat persistence or unrelated dependencies are introduced; a test runner is added only to cover new behavior.

**Post-design re-check**: Pass. The design keeps authorization and service access on the server, uses the existing application and service, and adds only the service data needed to enforce the approved tenant mapping.

## Project Structure

### Documentation (this feature)

```text
specs/001-chat-platform/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    └── chat-api.md
```

### Source Code (repository root)

```text
ai-client-invoice/
├── src/
│   ├── app/
│   │   ├── api/chat/route.ts          # Authenticated chat proxy
│   │   └── dashboard/page.tsx         # Protected chat page
│   ├── components/chat/               # Interactive transcript and composer
│   └── lib/
│       ├── auth0.ts                    # Auth0 audience configuration
│       └── chat/                       # Request validation and service client
└── tests/                              # Focused UI and route tests

ai-engineer/
├── app/
│   ├── routers/ask.py                  # Resolve tenant and handle context
│   ├── schemas.py                      # Request/history validation
│   └── agent/loop.py                   # Add prior turns to agent context
├── app/internal/migrations/            # Tenant membership mapping
└── tests/                              # Service authorization and context tests
```

**Structure Decision**: Keep the current two-application arrangement. The
Next.js app owns the authenticated UI and a same-origin `/api/chat` boundary;
the existing FastAPI service remains responsible for tenant authorization and
AI processing. Reuse the protected `/dashboard` route rather than introducing
a second chat route.

## Complexity Tracking

No constitution violations require justification.
