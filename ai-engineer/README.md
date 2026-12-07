# Technical Challenge — Senior AI Engineer

## Context

You are inheriting **Billforge Support Copilot**, the support assistant of Billforge, a multi-tenant billing SaaS. It answers customer tickets using each customer's own knowledge base (policies, rates, FAQs), and it can look up invoices and issue credits. It is a prototype, and whoever built it is no longer on the team.

Product wants to go live with the first three customers in two weeks. It works in the demo, but **nobody on the team is comfortable putting it in front of real customers**, and nobody can quite say why.

Your task is the one you would get on day 1: assess how ready it is, prioritize the risks, and fix what matters most, **without breaking what works**.

## Setup

From this folder:

The chat model runs locally through Ollama (`llama3.1:8b` by default), and LangGraph
orchestrates tool calls. Run setup once to start the services, download the model, apply
database migrations, and load demo data:

```bash
bin/setup.sh
curl -s localhost:8080/v1/ask \
  -H 'Authorization: Bearer <access-token>' \
  -H 'Content-Type: application/json' \
  -d '{"tenant_id":"acme","question":"What is the refund policy for annual plans?"}'
```

On Windows, run this from Git Bash, or enable Docker Desktop integration for your WSL
distribution before running it there.

The model download can take several minutes the first time. The Ollama model and database
are stored in Docker volumes, so they persist between runs. Set `LLM_MODEL` before running
setup to download a different Ollama model. `OLLAMA_BASE_URL` is used when running the API
outside Docker, and `LLM_TIMEOUT_S` controls the model request timeout (120 seconds by default).

## Debugging in VS Code

No `.env` file or manually configured environment variables are needed for the
default local setup. Install the Python extension, select an interpreter with
this project installed (`pip install -e .`), then run the same one-step setup:

```bash
bin/setup.sh
```

Open **Run and Debug**, select **Run API and MCP locally**, and press **F5**.
This starts FastAPI on port `8080` from `ai-engineer/` and MCP on port `8085`
from the independent `ai-mcp-invoice/` project.
Set breakpoints in the app (for example, in `app/routers/ask.py`) and send
a request to `http://localhost:8080/v1/ask`. Both launch configurations connect to the Compose Ollama
container through `http://127.0.0.1:11435`. This avoids accidentally using a
separate Ollama installation on the host. The Compose Ollama port is bound only
to the local machine, as is the embedding service port used by the host-run
debugger. The debugger also uses a Selector event loop on Windows for Psycopg
compatibility. PostgreSQL, Ollama, and the embedding service stay in Docker.
The local API debug configuration loads variables from `ai-engineer/.env`; the
MCP debug configuration loads variables from `ai-mcp-invoice/.env`. Add Auth0
settings to both files when using authenticated endpoints. Docker Compose also
reads `ai-engineer/.env` for its `${VARIABLE}` substitutions.
Keep `.env` private and do not commit credentials.
If you already ran `bin/setup.sh`, stop the Compose API and MCP containers before
launching both services locally to avoid port conflicts:

```bash
docker compose stop api mcp
```

**Save the output of `bin/bench.sh` before you change anything**: it is your latency and cost baseline. There are **10 tests** that run in CI and **must stay green**. If a change of yours breaks them, either fix them with good judgment or explain why the test was wrong. The embedding service remains a local simulation; no external API key is required.

`langchain-ollama` connects the application to Ollama and provides its chat/tool-calling
interface. The direct `ollama` dependency exposes provider errors so failed requests keep
the app's explicit upstream-error and retry behavior. `langgraph` classifies each request,
routes knowledge questions through tenant-scoped retrieval, and manages billing tool calls
and model execution with a bounded number of iterations.

## MCP tools

The REST API's `/v1` endpoints and standalone MCP `/mcp` endpoint require an
Auth0 access token. Set `AUTH0_DOMAIN`, `AUTH0_AUDIENCE`, and
`AUTH0_ISSUER` in the API and MCP environments.
`AUTH0_DOMAIN` is your Auth0 tenant or custom domain (with or without `https://`);
the audience and issuer must exactly match the values used when issuing the
access token. Send the token as `Authorization: Bearer <access-token>` when
calling the REST API.
Tokens are checked against the domain's JWKS and must have a valid RS256
signature, issuer, audience, and expiration. `/health` remains public for
service health checks. In Docker Compose these values are passed through from
the host environment. `/v1` and MCP requests return `503` if Auth0 settings are
missing. The API uses its own Auth0 machine-to-machine credentials to obtain a
separate access token when calling its configured MCP server. Set
`MCP_AUTH0_CLIENT_ID` and `MCP_AUTH0_CLIENT_SECRET` on the API, and authorize
that Auth0 machine-to-machine application for `AUTH0_AUDIENCE`. The API still
requires caller authentication; the caller's token is not forwarded to MCP.
This authenticates the token only: the request's `tenant_id` is not yet matched
to an Auth0 claim and must not be treated as an authorization boundary. The
direct `PyJWT[crypto]` dependency provides JWT parsing and RS256/JWKS
signature checks.

The API runs separately at `http://localhost:8080`, and the support-question
workflow is available as the `ask` MCP tool over Streamable HTTP at
`http://localhost:8085/mcp` from the standalone MCP service. It accepts
`tenant_id`, `question`, and an optional `idempotency_key`, and returns an answer
with its knowledge sources.

The `ask_knowledge` tool accepts `tenant_id` and `question` and answers using
tenant-scoped knowledge sources only; it does not perform billing actions. For
VS Code, configure the MCP server to prompt for an Auth0 access token:

```json
{
  "inputs": [
    {
      "type": "promptString",
      "id": "auth0-access-token",
      "description": "Auth0 access token for the Billforge MCP server",
      "password": true
    }
  ],
  "servers": {
    "billforge": {
      "type": "http",
      "url": "http://localhost:8085/mcp",
      "headers": {
        "Authorization": "Bearer ${input:auth0-access-token}"
      }
    }
  }
}
```

Docker Compose starts FastAPI on port `8080` from `ai-engineer/` and the
independently packaged MCP service on port `8085` from `ai-mcp-invoice/`.
Override the host ports with `API_PORT` or `MCP_PORT` if needed. The MCP service
is only available at `http://localhost:8085/mcp`. Each project has its own
source, dependency manifest, and container image; both connect to the same
PostgreSQL database through `DATABASE_URL`. To run MCP separately, use the
Compose configuration in `ai-mcp-invoice/` and set `DATABASE_URL` to that
database.
Set `MCP_SERVER_URL` to point the API at an external MCP server. Docker Compose
defaults it to `http://mcp:8085/mcp`.

The official `mcp` Python SDK is a runtime dependency because it implements the MCP
protocol, Streamable HTTP transport, and tool input/output handling. MCP host validation
allows loopback hosts by default; set `MCP_ALLOWED_HOSTS` to a comma-separated list of
the exact host patterns when serving it under another hostname. An Auth0
access token is required to call the MCP endpoint. A tenant ID is a routing
value, not an authorization credential.

## What to deliver

### 1. `FINDINGS.md`

For each finding: what it is (with `file:line`), why it matters, its severity, and whether you fixed it or not. **Ordered by priority, with your criteria written down.**

In the same document, also answer these questions:

1. An enterprise customer of Billforge asks whether their data can show up in the answers another customer receives. What do you tell them today, based on what you saw in the system, and what evidence would you show them?
2. The product team wants the assistant to issue credits automatically whenever it considers it reasonable. What would have to be true before enabling that in production?
3. You make a change that should improve answer quality. How do you know, with numbers, whether it got better or worse? What would you measure before touching anything?

### 2. The fixes

Atomic commits, using conventional commits, from branches. Wrap up with **one Pull Request** using the repo's template: what you changed, why, how you verified it, and what risk it carries. Include **before and after evidence** pasted in the PR (test output, bench output, or whatever commands you use).

### 3. AI usage log

An `AI_LOG.md` file or a `prompts/` folder with your prompts exactly as you wrote them, transcripts, and any rules or context files you used. **Raw, not a polished summary.** We work AI-first: using AI counts in your favor, using it without judgment shows, and so does not using it at all.

## Rules

- You can use any tools you want, **as long as you justify every new dependency**.
- It doesn't need to be perfect. **It does need to not be broken.** If something stopped working because of a change you made, say so.
- Code and comments in English. `FINDINGS.md` in whichever language you prefer.

## How we evaluate

In order of weight: **prioritization judgment** > risks actually fixed and verified > code quality > process (commits, PR, green tests).

There is no live technical review: **everything you want us to know has to be in writing.** If you pass, the next stage is an interview with the team.

## Submission

Send a link to the repo (with access granted) and a link to the PR by email, within **3 days** of receiving this brief.

Questions about the brief: ask the contact listed in the README at the root of the repo. Asking good questions counts too.
