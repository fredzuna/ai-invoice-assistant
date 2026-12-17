# Tasks: Chat Platform

**Input**: Design documents from `ai-client-invoice/specs/001-chat-platform/`

**Prerequisites**: `plan.md`, `spec.md`; also `research.md`, `data-model.md`,
`contracts/chat-api.md`, and `quickstart.md`.

**Organization**: Tasks are grouped by user story so each increment can be
implemented and validated independently after the shared foundation.

## Phase 1: Setup

**Purpose**: Establish a focused client test environment for the new behavior.

- [X] T001 Configure Node.js 20-compatible Vitest and React Testing Library, add a non-watch `test` script in `ai-client-invoice/package.json`, and create the test configuration and shared setup in `ai-client-invoice/vitest.config.ts` and `ai-client-invoice/tests/setup.ts`.

## Phase 2: Foundational

**Purpose**: Prepare trusted server-side configuration and tenant authorization
before feature requests can access invoice data.

- [X] T002 [P] Add server-only `AUTH0_AUDIENCE` and `AI_ENGINEER_API_URL` configuration to `ai-client-invoice/.env.example` and `ai-client-invoice/src/lib/auth0.ts`; do not expose these values to client bundles.
- [X] T003 [P] Create the tenant membership migration in `ai-engineer/app/internal/migrations/003_add_tenant_memberships.sql`, defining `Tenant Membership.auth0_subject` as unique and sourced from verified Auth0 `sub`, and `Tenant Membership.tenant_id` as a foreign key to `tenants.id`, as specified in `ai-client-invoice/specs/001-chat-platform/data-model.md`.
- [X] T004 Implement the server-side membership lookup in `ai-engineer/app/services/tenant_access.py`, resolving `Tenant Membership.auth0_subject` to `Tenant Membership.tenant_id` using the canonical field constraints in `ai-client-invoice/specs/001-chat-platform/data-model.md`; return an authorization failure when no mapping exists.

**Checkpoint**: The API audience and service URL are configured server-side,
and the service has the persistence and lookup needed to authorize tenants.

## Phase 3: User Story 1 - Ask a question and receive an answer (Priority: P1)

**Goal**: An authenticated user can submit a question, see a pending response
and answer, and ask follow-ups with earlier completed turns as context.

**Independent Test**: Sign in, submit a valid question, verify the question and
pending state appear, then verify the answer follows it. Submit a follow-up and
verify that the previous completed turns reach the AI service as context.

### Tests for User Story 1

- [X] T005 [P] [US1] Add client tests for valid chat submission, pending state, ordered user/assistant messages, and the same-origin request contract in `ai-client-invoice/tests/chat/chat-panel.test.tsx` and `ai-client-invoice/tests/chat/chat-route.test.ts`.
- [X] T006 [P] [US1] Add FastAPI tests for a mapped Auth0 subject, valid question/history request, and idempotency forwarding in `ai-engineer/tests/test_api.py`.

### Implementation for User Story 1

- [X] T007 [P] [US1] Extend `AskRequest` in `ai-engineer/app/schemas.py` with validated prior-turn history and a temporary optional legacy `tenant_id`; enforce `Message.role` and `Message.content` rules from `ai-client-invoice/specs/001-chat-platform/data-model.md` and the 20-message bound in `ai-client-invoice/specs/001-chat-platform/contracts/chat-api.md`.
- [X] T008 [US1] Update `ai-engineer/app/routers/ask.py` to obtain the verified Auth0 subject, resolve the tenant through the membership lookup, reject missing mappings and conflicting legacy tenant IDs, and pass the resolved tenant plus validated history to the agent. Keep `Idempotency-Key` connected to the existing billing action.
- [X] T009 [P] [US1] Update `run_agent` in `ai-engineer/app/agent/loop.py` to initialize model context from the supplied completed prior user/assistant turns before the current question, while keeping system prompts and tool messages service-controlled.
- [X] T010 [P] [US1] Implement `POST /api/chat` in `ai-client-invoice/src/app/api/chat/route.ts`: validate the browser contract, require the Auth0 session, retrieve the access token for the configured audience server-side, forward the question/history and `submission_id` as `Idempotency-Key` to `/v1/ask`, and return the validated answer shape without exposing upstream details.
- [X] T011 [P] [US1] Create the in-memory chat state and transcript in `ai-client-invoice/src/components/chat/chat-panel.tsx`, implementing `Active Conversation.id`, `Active Conversation.messages`, and `Message.id`, `Message.role`, `Message.content`, `Message.status`, `Message.sequence`, and `Message.createdAt` according to `ai-client-invoice/specs/001-chat-platform/data-model.md`; show the user message immediately and an assistant pending placeholder until completion.
- [X] T012 [US1] Replace the placeholder dashboard content with the chat panel in `ai-client-invoice/src/app/dashboard/page.tsx`, preserving its server-side authentication check and sign-in return path.

**Checkpoint**: The protected dashboard supports a complete authenticated
question/answer exchange and passes prior completed turns to the service.

## Phase 4: User Story 2 - Compose and navigate messages (Priority: P2)

**Goal**: Users can compose multiline messages and use the chat comfortably
with keyboard or touch across supported screen sizes.

**Independent Test**: Verify Enter submits, Shift+Enter inserts a newline,
invalid trimmed question lengths are rejected with feedback, the latest
exchange scrolls into view, and the interface remains usable from 320 to 1,920
pixels wide without horizontal page scrolling.

### Tests for User Story 2

- [X] T013 [P] [US2] Add composer tests for Enter submission, Shift+Enter newline behavior, blank and out-of-range validation, and keyboard focus in `ai-client-invoice/tests/chat/chat-composer.test.tsx`.

### Implementation for User Story 2

- [X] T014 [US2] Implement multiline composition, Enter/Shift+Enter handling, visible question-length feedback, and submit-control keyboard access in `ai-client-invoice/src/components/chat/chat-panel.tsx`, applying `Message.content` constraints from `ai-client-invoice/specs/001-chat-platform/data-model.md`.
- [X] T015 [P] [US2] Add responsive chat layout, visible focus states, and latest-message scrolling while preserving transcript review in `ai-client-invoice/src/app/globals.css` and `ai-client-invoice/src/components/chat/chat-panel.tsx`.

**Checkpoint**: Message composition and navigation work by keyboard and touch,
and the layout is usable across mobile, tablet, and desktop widths.

## Phase 5: User Story 3 - Recover from errors and authentication expiry (Priority: P2)

**Goal**: Failures and expired authentication are explicit and recoverable,
without duplicate requests, false answers, or disclosure of sensitive details.

**Independent Test**: Simulate an unavailable service and an invalid/expired
session. Verify the question remains visible, the user sees a safe error, a
retry reuses its submission ID, pending requests cannot be duplicated, and
authentication returns through the existing sign-in flow. Verify an unmapped
subject is denied without tenant data.

### Tests for User Story 3

- [X] T016 [P] [US3] Add client and route tests for upstream errors, malformed/empty answers, expired authentication, safe error messages, retry identifiers, and duplicate submission prevention in `ai-client-invoice/tests/chat/chat-recovery.test.tsx` and `ai-client-invoice/tests/chat/chat-route-errors.test.ts`.
- [X] T017 [P] [US3] Add backend tests for missing tenant membership and conflicting legacy tenant IDs returning authorization failures without data access in `ai-engineer/tests/test_api.py`.

### Implementation for User Story 3

- [X] T018 [US3] Map service authentication, authorization, validation, and upstream failures to the documented same-origin response statuses in `ai-client-invoice/src/app/api/chat/route.ts`; do not return exception details, credentials, or token values.
- [X] T019 [US3] Implement chat recovery in `ai-client-invoice/src/components/chat/chat-panel.tsx`: retain failed questions, show non-sensitive actionable errors, prevent a second in-flight submission, retry with the same `Message.id`, and redirect expired sessions through `/auth/login?returnTo=%2Fdashboard`.

**Checkpoint**: Users can recover from service failures or reauthenticate,
while unmapped users cannot access tenant data.

## Phase 6: Polish and Cross-Cutting Validation

**Purpose**: Verify the integrated feature and keep setup guidance aligned.

- [X] T020 [P] Update `ai-client-invoice/specs/001-chat-platform/quickstart.md` with the final environment names, startup commands, and any implementation-specific validation notes; align `ai-client-invoice/README.md` if its setup instructions changed.
- [ ] T021 Run client tests, lint, typecheck, and production build using `ai-client-invoice/package.json`, run the AI service tests from `ai-engineer/pyproject.toml`, and complete the authentication, tenant-isolation, follow-up, retry, and responsive checks in `ai-client-invoice/specs/001-chat-platform/quickstart.md`.

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No feature dependencies; creates the client test harness.
- **Foundational (Phase 2)**: Depends on Setup. The membership lookup depends
  on the membership migration. This phase blocks chat service integration.
- **US1 (Phase 3)**: Depends on the shared foundation. Its client and backend
  tests should be written before their corresponding implementation tasks.
- **US2 (Phase 4)**: Depends on the US1 chat panel and transcript.
- **US3 (Phase 5)**: Depends on the US1 route and panel; it adds recovery and
  denial behavior to those existing paths.
- **Polish (Phase 6)**: Depends on all selected stories.

### User Story Dependencies

- **US1 (P1)**: Starts after the foundation; delivers the MVP.
- **US2 (P2)**: Builds on the US1 composer and transcript UI.
- **US3 (P2)**: Builds on the US1 proxy and transcript state to add recovery.

### Parallel Opportunities

- T002 and T003 can run in parallel; T004 follows T003.
- T005 and T006 can run in parallel after the test harness is ready.
- After T007, T008 and T009 can be developed in parallel; T010 and T011 are
  also separate client implementation tasks. T012 follows T011.
- T013 is independent of backend work and can run alongside US2 implementation
  planning; T015 can proceed separately from T014 when file changes are
  coordinated.
- T016 and T017 can run in parallel. T018 and T020 touch separate apps; T019
  follows the client recovery contract.
- T020 can run alongside final implementation; T021 runs after integration.

## Parallel Example: User Story 1

```text
1. T005 client tests and T006 backend tests
2. T007 request schema, T010 client proxy, and T011 chat panel
3. T008 tenant-aware endpoint and T009 agent context
4. T012 dashboard integration after T011
```

## Implementation Strategy

### MVP First (User Story 1)

1. Complete Setup and Foundational tasks.
2. Complete US1 tests and implementation.
3. Validate an authenticated question and follow-up end-to-end.
4. Stop and verify the MVP before adding keyboard/responsive refinements and
   expanded recovery behavior.

### Incremental Delivery

1. Deliver US1 as the authenticated ask-and-answer MVP.
2. Add US2 composition and responsive interaction; validate independently.
3. Add US3 recovery and authorization-denial behavior; validate independently.
4. Complete quickstart scenarios and all client/backend quality gates.

## Task Format Validation

Every implementation task above uses a checkbox, sequential task ID, a
parallel marker only where applicable, a user-story label only in story
phases, and one or more explicit file paths.
