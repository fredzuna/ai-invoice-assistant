from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from app.auth import (
    Auth0ConfigurationError,
    Auth0Unavailable,
    InvalidAuth0Token,
    validate_auth0_token,
)
from app.config import get_settings
from app.lifecycle import lifespan_resources
from app.mcp_server import create_mcp_server, create_transport_security


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with lifespan_resources(app):
        async with mcp.session_manager.run():
            yield


app = FastAPI(title="Billforge Support Copilot MCP", lifespan=lifespan)


@app.middleware("http")
async def require_mcp_bearer_token(request: Request, call_next):
    settings = get_settings()
    auth0_settings = (
        settings.auth0_domain,
        settings.auth0_audience,
        settings.auth0_issuer,
    )
    authorization = request.headers.get("Authorization", "")
    scheme, separator, provided_token = authorization.partition(" ")
    if not all(auth0_settings):
        return JSONResponse(
            status_code=503,
            content={"detail": "Auth0 is not fully configured"},
        )

    if scheme.lower() != "bearer" or not separator or not provided_token.strip():
        return JSONResponse(
            status_code=401,
            content={"detail": "Missing or invalid bearer token"},
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        await run_in_threadpool(validate_auth0_token, provided_token.strip(), settings)
    except Auth0ConfigurationError as exc:
        return JSONResponse(status_code=503, content={"detail": str(exc)})
    except Auth0Unavailable:
        return JSONResponse(
            status_code=503,
            content={"detail": "Authentication provider unavailable"},
        )    
    except InvalidAuth0Token:
        return JSONResponse(
            status_code=401,
            content={"detail": "Missing or invalid bearer token"},
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    return await call_next(request)


mcp = create_mcp_server(app)
app.mount(
    "/mcp",
    mcp.streamable_http_app(
        streamable_http_path="/",
        transport_security=create_transport_security(),
    ),
)
