# Chat Platform Data Model

## Active Conversation

The client keeps one active conversation in page memory. It is not persisted
across reloads and does not create saved-chat records.

| Field | Type | Constraints |
|---|---|---|
| `id` | string | Unique for the active page session |
| `messages` | ordered list of `Message` | Chronological display order |

## Message

| Field | Type | Constraints |
|---|---|---|
| `id` | string | Unique within the active conversation; the user message ID is the stable retry key |
| `role` | `user` or `assistant` | Only these roles may be sent as prior-turn context |
| `content` | string | User question is 3–2,000 characters after trimming; completed assistant content is non-empty |
| `status` | `pending`, `complete`, or `failed` | User message is visible immediately; the assistant placeholder changes from pending to complete or failed |
| `sequence` | integer | Monotonically increasing within the active conversation |
| `createdAt` | timestamp | Used for display and ordering diagnostics |

The user message remains visible if its request fails. An assistant response
placeholder shows pending, complete, or failed state. Failed and pending
assistant messages are excluded from future context. A retry of the same
submission reuses the user message ID; an edited or new question gets a new ID.

## Tenant Membership

The AI service resolves the tenant from the verified Auth0 subject. Its
`tenant_memberships` relation contains:

| Field | Type | Constraints |
|---|---|---|
| `auth0_subject` | string | Required, unique, sourced only from the verified token's `sub` claim |
| `tenant_id` | string | Required foreign key to the existing `tenants.id` |

This feature assumes one tenant per Auth0 subject. A missing mapping denies
access. Membership records are managed by a trusted server-side provisioning
process; no membership UI is in scope. The client never supplies or selects a
tenant.

## Request Context

The service receives the current question plus up to the 20 most recent,
ordered, completed prior messages. The current question is sent separately.
Only `user` and `assistant` roles are accepted; system prompts and tool messages
are generated and controlled by the service. Browser-supplied history is
untrusted context and cannot establish identity or tenant authorization.

No access tokens, tenant membership records, pending messages, or failed
assistant messages are stored in the conversation.
