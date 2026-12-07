import os
from dataclasses import dataclass
from functools import lru_cache

EMBEDDING_DIM = 512  # must match vector(512) in the initial migration


@dataclass(frozen=True)
class Settings:
    database_url: str
    ollama_base_url: str
    llm_model: str
    embedding_base_url: str
    mcp_server_url: str | None
    auth0_domain: str | None
    auth0_audience: str | None
    auth0_issuer: str | None
    mcp_auth0_client_id: str | None
    mcp_auth0_client_secret: str | None
    llm_timeout_s: float
    embedding_timeout_s: float
    db_pool_max_size: int


@lru_cache
def get_settings() -> Settings:
    return Settings(
        database_url=os.environ.get(
            "DATABASE_URL", "postgresql://billforge:billforge@localhost:5432/billforge"
        ),
        ollama_base_url=os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434"),
        llm_model=os.environ.get("LLM_MODEL", "llama3.1:8b"),
        embedding_base_url=os.environ.get("EMBEDDING_BASE_URL", "http://localhost:8002"),
        mcp_server_url=os.environ.get("MCP_SERVER_URL"),
        auth0_domain=os.environ.get("AUTH0_DOMAIN"),
        auth0_audience=os.environ.get("AUTH0_AUDIENCE"),
        auth0_issuer=os.environ.get("AUTH0_ISSUER"),
        mcp_auth0_client_id=os.environ.get("MCP_AUTH0_CLIENT_ID"),
        mcp_auth0_client_secret=os.environ.get("MCP_AUTH0_CLIENT_SECRET"),
        llm_timeout_s=float(os.environ.get("LLM_TIMEOUT_S", "120")),
        embedding_timeout_s=float(os.environ.get("EMBEDDING_TIMEOUT_S", "3")),
        db_pool_max_size=int(os.environ.get("DB_POOL_MAX_SIZE", "10")),
    )
