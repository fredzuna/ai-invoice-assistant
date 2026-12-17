from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Message(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1)


class AskRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    tenant_id: str | None = Field(
        default=None,
        pattern=r"^[a-z0-9][a-z0-9_-]{1,39}$",
    )
    question: str = Field(min_length=3, max_length=2000)
    history: list[Message] = Field(default_factory=list, max_length=20)


class Source(BaseModel):
    document_id: str
    title: str
    score: float


class AskResponse(BaseModel):
    answer: str
    sources: list[Source]
