# Chat Platform Research

## Auth0 access token and server boundary

- **Decision**: Have the App Router `/api/chat` Route Handler call the existing
  Auth0 server SDK to obtain an access token for the configured AI API audience.
  Configure that audience through server environment settings and forward the
  token only from the Route Handler to the AI service.
- **Rationale**: The installed Auth0 SDK 4.33 type declarations document
  `getAccessToken({ audience })` for App Router Route Handlers and return the
  token server-side. The SDK notes that Server Components cannot persist
  refreshed cookies, so token retrieval belongs in the Route Handler, not the
  chat page. The existing middleware and session integration can be reused.
- **Alternatives considered**: Sending a browser-held token directly to the
  service would expose credentials to client code. Retrieving/refreshing a
  token from a Server Component risks not persisting the refreshed session.

## AI service contract

- **Decision**: Proxy to the existing versioned `POST /v1/ask` endpoint, with
  the endpoint base URL configured server-side. Extend its request to accept
  bounded history and derive tenant identity from the validated Auth0 subject.
- **Rationale**: The service is mounted under `/v1`; its existing question
  validation accepts 3–2,000 trimmed characters, requires Auth0 bearer
  authentication, returns `answer` and `sources`, and accepts an
  `Idempotency-Key`. The client-facing route avoids exposing service topology
  and credentials.
- **Alternatives considered**: Calling a bare `/ask` endpoint would not match
  the current route. Trusting a browser-provided `tenant_id` would not satisfy
  the clarified authorization requirement.

## Tenant authorization

- **Decision**: Add a server-side Auth0-subject-to-tenant membership relation
  in the AI service. Resolve tenant access from the verified token's `sub`
  claim, fail closed when no mapping exists, and reject a legacy request
  `tenant_id` that conflicts with the mapping. Membership creation is handled
  through trusted provisioning, not a user-facing selector.
- **Rationale**: The service already stores tenants but has no user membership
  relation. The requested association must be enforced where tenant data is
  accessed; client-side checks are insufficient. The current feature models
  one tenant per Auth0 subject.
- **Alternatives considered**: Accepting `tenant_id` from the browser or
  treating it as authorization would permit cross-tenant access. A user-facing
  tenant selector is outside the approved scope.

## Follow-up context and idempotency

- **Decision**: Keep the transcript in page memory. Send the latest 20
  completed prior user/assistant messages separately from the current question.
  Treat browser-supplied history as untrusted context, never as identity or
  authorization. Forward the current user message ID as the AI service's
  `Idempotency-Key`, not as a body field.
- **Rationale**: The current service starts each agent request with an empty
  message list, so follow-up support requires an explicit history contract and
  agent-loop change. The service already accepts an idempotency header, which
  allows a retry of the same submission to reuse its key without changing the
  request model.
- **Alternatives considered**: Persisting conversations would exceed the
  session-only requirement. Sending failed or pending messages as context
  could misrepresent what the assistant answered.

## Testing approach

- **Decision**: Add focused tests for request validation, duplicate-submit and
  transcript state, the authenticated proxy boundary, and backend tenant and
  history behavior. Keep the existing lint, typecheck, and build checks, and
  document configured browser scenarios for Auth0 and the live service.
- **Rationale**: The client currently has no test script or test files. The
  official Next.js Vitest guide supports Vitest with React Testing Library for
  unit tests and notes that async Server Components require end-to-end testing.
  The repository supports Node.js 20+, so selected test-tool versions must
  remain compatible with that minimum.
- **Alternatives considered**: Relying only on lint/build would not verify chat
  behavior or authorization failures. Testing Auth0 and the external AI
  provider in every unit test would make tests environment-dependent.

## References

- Existing client configuration: `src/lib/auth0.ts`, `src/middleware.ts`,
  `src/app/dashboard/page.tsx`, and `package.json`.
- Installed `@auth0/nextjs-auth0` 4.33 declarations:
  `node_modules/@auth0/nextjs-auth0/dist/server/client.d.ts` and
  `node_modules/@auth0/nextjs-auth0/dist/types/index.d.ts`.
- Next.js testing guide:
  <https://nextjs.org/docs/app/guides/testing/vitest>.
- Existing service contract and behavior: `ai-engineer/app/routers/ask.py`,
  `ai-engineer/app/schemas.py`, `ai-engineer/app/auth.py`, and
  `ai-engineer/app/agent/loop.py`.
