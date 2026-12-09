# Chat Platform Quickstart

## Prerequisites

- Node.js 20 or newer and npm.
- The existing Auth0 Regular Web Application, configured for the client.
- The AI service running or reachable, with a trusted Auth0-subject-to-tenant
  membership provisioned for the signed-in test user.
- Auth0 configured to issue access tokens for the AI service audience.

## Configure and run

1. Configure the client environment in `.env.local` (do not commit it):
   - Existing Auth0 settings from `.env.example`.
   - `AUTH0_AUDIENCE`: the AI service's Auth0 API audience.
   - `AI_ENGINEER_API_URL`: the AI service base URL; the application appends
     `/v1/ask`.
2. Ensure the Auth0 application allows the local callback URL
   `http://localhost:3000/auth/callback` and return to the protected chat route
   after login.
3. Start the AI service using its existing documented procedure and ensure its
   API has the tenant membership for the test user's verified Auth0 subject.
4. From `ai-client-invoice/`, install dependencies if needed and run:

   ```bash
   npm install
   npm run dev
   ```

5. Open `http://localhost:3000`, sign in, and use the protected chat at
   `/dashboard`.

## Validation scenarios

1. **Authentication**: Open `/dashboard` in a signed-out browser. The existing
   Auth0 login flow must run and return to the chat.
2. **Question and follow-up**: Submit a valid question, verify the user message
   and pending state appear, then verify the answer. Ask a follow-up that
   refers to the first turn and confirm the service receives the completed
   prior context.
3. **Input and keyboard behavior**: Verify whitespace and questions outside
   3–2,000 trimmed characters are rejected; Enter submits, Shift+Enter inserts
   a newline, and controls remain keyboard accessible.
4. **Duplicate prevention and retry**: Attempt repeated submission while a
   request is pending and verify only one exchange is sent. Simulate an
   upstream failure, verify a non-sensitive error, then retry with the same
   submission ID and idempotency key.
5. **Authorization**: Use a user with no tenant membership and verify access is
   denied without returning tenant data. Use an expired/invalid token and
   verify the existing sign-in flow is used.
6. **Responsive layout**: Check widths from 320 to 1,920 pixels; messages and
   composer must remain usable without horizontal page scrolling.

## Automated checks

Run the focused test suite and existing quality gates:

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

The backend authorization, history validation, idempotency, and agent-context
tests must also pass in the AI service project.
