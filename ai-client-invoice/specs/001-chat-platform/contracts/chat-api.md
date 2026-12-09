# Chat API Contracts

## Browser to Chat Application

`POST /api/chat`

The browser sends the current question and completed prior turns. It does not
send an access token or tenant identifier. `submission_id` is the stable ID of
the current user message and is reused only when retrying that same submission.

```json
{
  "submission_id": "chat-message-uuid",
  "question": "What about the earlier invoice?",
  "history": [
    { "role": "user", "content": "What is the status of invoice INV-ACME-0001?" },
    { "role": "assistant", "content": "The invoice is open." }
  ]
}
```

The application validates the request, verifies the Auth0 session, obtains an
API access token server-side, and forwards `submission_id` as the service
`Idempotency-Key` header. The access token and tenant identity are never
returned to the browser.

Successful response:

```json
{
  "answer": "The invoice is still open."
}
```

The application rejects invalid questions or history with `400`, unauthenticated
requests with `401`, missing tenant membership with `403`, and upstream
availability failures with `502` or `503`. Error responses contain user-safe
messages and no credentials or internal exception details.

## Chat Application to AI Service

`POST /v1/ask`

The AI service is mounted under `/v1`; `/ask` is its existing route.

Required headers:

```text
Authorization: Bearer <Auth0 access token>
Idempotency-Key: <stable submission ID>
Content-Type: application/json
```

Request body:

```json
{
  "question": "What about the earlier invoice?",
  "history": [
    { "role": "user", "content": "What is the status of invoice INV-ACME-0001?" },
    { "role": "assistant", "content": "The invoice is open." }
  ]
}
```

`question` is required and contains 3–2,000 characters after trimming.
`history` is an ordered list of up to 20 completed prior messages; each entry
has a `role` of `user` or `assistant` and non-empty `content`. The current
question is not duplicated in `history`. The service rejects system/tool roles
and treats client-supplied history as untrusted context.

New chat requests omit `tenant_id`. The service resolves the tenant from the
verified Auth0 subject and fails closed if no membership exists. For
backward compatibility, the service may accept the existing `tenant_id` field
as optional, but it must reject a value that does not match the trusted
membership mapping. `Idempotency-Key` carries the submission ID; it is not
duplicated in the service request body.

Successful response (existing shape):

```json
{
  "answer": "The invoice is still open.",
  "sources": [
    { "document_id": "acme-policy-001", "title": "Invoice Status", "score": 0.91 }
  ]
}
```

The chat displays `answer`; source metadata is retained by the service contract
but is not displayed in this feature.

| Status | Meaning | Chat behavior |
|---|---|---|
| `401` | Missing, expired, or invalid bearer token | Start the existing sign-in flow and return to chat |
| `403` | No trusted user-to-tenant membership or conflicting legacy tenant ID | Show an access-unavailable message |
| `422` | Invalid question or history at the service boundary | Show a validation message; do not retry automatically |
| `502` | AI model service unavailable | Show a retryable service error |
| `503` | Auth0 or service configuration unavailable | Show a retryable service error without exposing details |
