from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.lifecycle import lifespan_resources
from app.mcp_server import create_mcp_server, create_transport_security


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with lifespan_resources(app):
        async with mcp.session_manager.run():
            yield


app = FastAPI(title="Billforge Support Copilot MCP", lifespan=lifespan)
mcp = create_mcp_server(app)
app.mount(
    "/mcp",
    mcp.streamable_http_app(
        streamable_http_path="/",
        transport_security=create_transport_security(),
    ),
)
