from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, Header, HTTPException
from psycopg_pool import AsyncConnectionPool

from app.agent.knowledge import KNOWLEDGE_SYSTEM_PROMPT, generate_knowledge_answer
from app.agent.loop import run_agent
from app.auth import get_current_user
from app.clients.embeddings import EmbeddingClient
from app.clients.errors import UpstreamError
from app.clients.llm import LLMClient
from app.dependencies import get_embedder, get_llm, get_pool
from app.rag.search import RetrievedChunk
from app.schemas import AskRequest, AskResponse, Source

router = APIRouter(tags=["ask"], dependencies=[Depends(get_current_user)])


def _unique_sources(chunks: list[RetrievedChunk]) -> list[Source]:
    """One source per document, in retrieval order (best chunk first)."""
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


@router.post("/ask", response_model=AskResponse)
async def ask(
    body: AskRequest,
    pool: Annotated[AsyncConnectionPool, Depends(get_pool)],
    llm: Annotated[LLMClient, Depends(get_llm)],
    embedder: Annotated[EmbeddingClient, Depends(get_embedder)],
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> AskResponse:
    try:
        return await answer_question(
            body=body,
            pool=pool,
            llm=llm,
            embedder=embedder,
            idempotency_key=idempotency_key,
        )
    except UpstreamError as exc:
        raise HTTPException(status_code=502, detail="model service unavailable") from exc
