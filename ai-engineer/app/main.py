from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from langchain_ollama import ChatOllama

from app.clients.embeddings import EmbeddingClient
from app.clients.llm import LLMClient
from app.config import get_settings
from app.internal.db import create_pool
from app.middleware.metrics import MetricsMiddleware
from app.mcp_server import create_mcp_server, create_transport_security
from app.routers import ask, health


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    app.state.pool = await create_pool(settings.database_url, max_size=settings.db_pool_max_size)
    model = ChatOllama(
        #model=settings.llm_model,
        #base_url=settings.ollama_base_url,
        model="llama3.2",
        base_url="http://172.19.176.1:11434",
        temperature=0,
        async_client_kwargs={"timeout": settings.llm_timeout_s},
    )
    embedding_http = httpx.AsyncClient(
        base_url=settings.embedding_base_url, timeout=settings.embedding_timeout_s
    )
    app.state.llm = LLMClient(model)
    app.state.embedder = EmbeddingClient(embedding_http)
    try:
        async with mcp.session_manager.run():
            yield
    finally:
        await embedding_http.aclose()
        await app.state.pool.close()


app = FastAPI(title="Billforge Support Copilot", lifespan=lifespan)
mcp = create_mcp_server(app)
app.add_middleware(MetricsMiddleware)
app.include_router(health.router)
app.include_router(ask.router, prefix="/v1")
app.mount(
    "/mcp",
    mcp.streamable_http_app(
        streamable_http_path="/",
        transport_security=create_transport_security(),
    ),
)
