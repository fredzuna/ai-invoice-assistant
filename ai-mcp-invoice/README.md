# Billforge MCP Invoice

Standalone MCP server project. It owns its source, dependencies, and container
image; it connects directly to the same PostgreSQL database as the FastAPI
project through `DATABASE_URL`.

## Run with Docker Compose

Set `DATABASE_URL` to the shared PostgreSQL database and configure Auth0 and
the Ollama/embedding endpoints as needed. For example, from this directory:

```bash
DATABASE_URL=postgresql://billforge:billforge@host.docker.internal:5432/billforge \
docker compose up --build
```

The MCP Streamable HTTP endpoint is available at `http://localhost:8085/mcp`.
Override the host port with `MCP_PORT`. Configure `AUTH0_DOMAIN`,
`AUTH0_AUDIENCE`, and `AUTH0_ISSUER` to require caller tokens; requests return
503 until all three values are set.

The API project's Compose stack also builds this directory as its own image.
Within that stack, MCP and FastAPI run as separate containers, both connected
to the shared PostgreSQL service.

## Run locally

```bash
pip install -e .
uvicorn app.mcp_main:app --host 0.0.0.0 --port 8085
```

Set `DATABASE_URL`, `OLLAMA_BASE_URL`, `LLM_MODEL`, and `EMBEDDING_BASE_URL`
for local dependencies. Database schema migrations are owned by the API
project; this service expects the shared database to be initialized.
