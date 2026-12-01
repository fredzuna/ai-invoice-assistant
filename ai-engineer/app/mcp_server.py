import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI
from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import ValidationError

from app.clients.errors import UpstreamError
from app.routers.ask import answer_knowledge_question, answer_question
from app.schemas import AskRequest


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
