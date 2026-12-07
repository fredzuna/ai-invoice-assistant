from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from langchain_ollama import ChatOllama

from app.clients.embeddings import EmbeddingClient
from app.clients.llm import LLMClient
from app.config import get_settings
from app.internal.db import create_pool


@asynccontextmanager
async def lifespan_resources(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    app.state.pool = await create_pool(
        settings.database_url, max_size=settings.db_pool_max_size
    )
    model = ChatOllama(
        model=settings.llm_model,
        base_url=settings.ollama_base_url,
        temperature=0,
        async_client_kwargs={"timeout": settings.llm_timeout_s},
    )
    embedding_http = httpx.AsyncClient(
        base_url=settings.embedding_base_url, timeout=settings.embedding_timeout_s
    )
    app.state.llm = LLMClient(model)
    app.state.embedder = EmbeddingClient(embedding_http)
    try:
        yield
    finally:
        await embedding_http.aclose()
        await app.state.pool.close()
