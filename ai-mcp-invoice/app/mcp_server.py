import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any
from uuid import uuid4

from fastapi import FastAPI
from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from mcp.server.transport_security import TransportSecuritySettings
from psycopg_pool import AsyncConnectionPool
from pydantic import ValidationError

from app.agent.knowledge import KNOWLEDGE_SYSTEM_PROMPT, generate_knowledge_answer
from app.agent.loop import run_agent
from app.clients.embeddings import EmbeddingClient
from app.clients.errors import UpstreamError
from app.clients.llm import LLMClient
from app.rag.search import RetrievedChunk
from app.schemas import AskRequest, AskResponse, Source


def _unique_sources(chunks: list[RetrievedChunk]) -> list[Source]:
    seen: set[str] = set()
    sources: list[Source] = []
    for chunk in chunks:
        if chunk.document_id in seen:
            continue
        seen.add(chunk.document_id)
        sources.append(
            Source(document_id=chunk.document_id, title=chunk.title, score=round(chunk.score, 4))
        )
    return sources


async def answer_question(
    body: AskRequest,
    pool: AsyncConnectionPool,
    llm: LLMClient,
    embedder: EmbeddingClient,
    idempotency_key: str | None = None,
) -> AskResponse:
    result = await run_agent(
        tenant_id=body.tenant_id,
        question=body.question,
        pool=pool,
        llm=llm,
        embedder=embedder,
        idempotency_key=idempotency_key or str(uuid4()),
    )
    return AskResponse(answer=result.answer, sources=_unique_sources(result.sources))


async def answer_knowledge_question(
    body: AskRequest,
    pool: AsyncConnectionPool,
    llm: LLMClient,
    embedder: EmbeddingClient,
) -> AskResponse:
    answer, chunks = await generate_knowledge_answer(
        pool=pool,
        embedder=embedder,
        llm=llm,
        tenant_id=body.tenant_id,
        question=body.question,
        messages=[
            {"role": "system", "content": KNOWLEDGE_SYSTEM_PROMPT},
            {"role": "user", "content": f"Customer question:\n{body.question}"},
        ],
    )
    return AskResponse(answer=answer, sources=_unique_sources(chunks))


def create_mcp_server(app: FastAPI) -> MCPServer:
    @asynccontextmanager
    async def lifespan(_: MCPServer) -> AsyncIterator[dict[str, FastAPI]]:
        yield {"app": app}

    server = MCPServer("Billforge Support Copilot", lifespan=lifespan)

    @server.tool()
    async def ask(
        ctx: Context,
        tenant_id: str,
        question: str,
        idempotency_key: str | None = None,
    ) -> dict[str, Any]:
        """Answer a tenant-scoped support question and return relevant knowledge sources."""
        try:
            body = AskRequest(tenant_id=tenant_id, question=question)
        except ValidationError as exc:
            raise ValueError("Invalid tenant_id or question") from exc

        application = ctx.request_context.lifespan_context["app"]
        try:
            result = await answer_question(
                body=body,
                pool=application.state.pool,
                llm=application.state.llm,
                embedder=application.state.embedder,
                idempotency_key=idempotency_key,
            )
        except UpstreamError as exc:
            raise RuntimeError("model service unavailable") from exc
        return result.model_dump(mode="json")

    @server.tool()
    async def ask_knowledge(
        ctx: Context,
        tenant_id: str,
        question: str,
    ) -> dict[str, Any]:
        """Answer a tenant-scoped question using knowledge sources only."""
        try:
            body = AskRequest(tenant_id=tenant_id, question=question)
        except ValidationError as exc:
            raise ValueError("Invalid tenant_id or question") from exc

        application = ctx.request_context.lifespan_context["app"]
        try:
            result = await answer_knowledge_question(
                body=body,
                pool=application.state.pool,
                llm=application.state.llm,
                embedder=application.state.embedder,
            )
        except UpstreamError as exc:
            raise RuntimeError("model service unavailable") from exc
        return result.model_dump(mode="json")

    return server


def create_transport_security() -> TransportSecuritySettings:
    allowed_hosts = [
        host.strip()
        for host in os.environ.get(
            "MCP_ALLOWED_HOSTS", "localhost:*,127.0.0.1:*,[::1]:*"
        ).split(",")
        if host.strip()
    ]
    if not allowed_hosts:
        raise ValueError("MCP_ALLOWED_HOSTS must contain at least one host")
    return TransportSecuritySettings(
        allowed_hosts=allowed_hosts,
    )
