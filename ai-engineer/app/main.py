from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.lifecycle import lifespan_resources
from app.middleware.metrics import MetricsMiddleware
from app.mcp_server import create_mcp_server
from app.routers import ask, health


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with lifespan_resources(app):
        yield


app = FastAPI(title="Billforge Support Copilot", lifespan=lifespan)
mcp = create_mcp_server(app)
app.add_middleware(MetricsMiddleware)
app.include_router(health.router)
app.include_router(ask.router, prefix="/v1")
