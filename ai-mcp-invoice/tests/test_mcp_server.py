from dataclasses import replace

import httpx
import pytest
from mcp import Client

from app import mcp_main, mcp_server
from app.config import get_settings
from app.mcp_main import app, mcp
from app.schemas import AskResponse, Source


async def test_mcp_ask_tools_validate_tenant_and_return_answers(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def fake_answer(**_: object) -> AskResponse:
        return AskResponse(
            answer="Refunds are available within 30 days.",
            sources=[Source(document_id="acme-policy", title="Policy", score=0.9)],
        )

    monkeypatch.setattr(mcp_server, "answer_question", fake_answer)
    monkeypatch.setattr(mcp_server, "answer_knowledge_question", fake_answer)

    async with Client(mcp) as mcp_client:
        answer = await mcp_client.call_tool(
            "ask",
            {"tenant_id": "acme", "question": "What is the refund policy?"},
        )
        knowledge = await mcp_client.call_tool(
            "ask_knowledge",
            {"tenant_id": "acme", "question": "What is the refund policy?"},
        )
        invalid = await mcp_client.call_tool(
            "ask",
            {"tenant_id": "ACME; DROP TABLE", "question": "What is the refund policy?"},
        )

    assert answer.structured_content is not None
    assert answer.structured_content["answer"] == "Refunds are available within 30 days."
    assert knowledge.structured_content is not None
    assert knowledge.structured_content["sources"][0]["document_id"] == "acme-policy"
    assert invalid.is_error


async def test_mcp_http_requires_auth0_configuration(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        mcp_main,
        "get_settings",
        lambda: replace(
            get_settings(),
            auth0_domain=None,
            auth0_audience=None,
            auth0_issuer=None,
        ),
    )
    transport = httpx.ASGITransport(app=app)

    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post("/mcp", headers={"Authorization": "Bearer token"})

    assert response.status_code == 503
