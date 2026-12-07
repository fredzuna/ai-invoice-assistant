import httpx

from app.auth import Auth0ConfigurationError, auth0_base_url
from app.clients.errors import UpstreamError
from app.config import Settings


async def get_mcp_access_token(settings: Settings) -> str:
    if not settings.auth0_domain or not settings.auth0_audience:
        raise UpstreamError("Auth0 domain and audience are required for MCP tool requests")
    if not settings.mcp_auth0_client_id or not settings.mcp_auth0_client_secret:
        raise UpstreamError("MCP Auth0 client credentials are not configured")

    try:
        url = f"{auth0_base_url(settings.auth0_domain)}/oauth/token"
    except Auth0ConfigurationError as exc:
        raise UpstreamError("Auth0 domain is invalid for MCP authentication") from exc
    payload = {
        "grant_type": "client_credentials",
        "client_id": settings.mcp_auth0_client_id,
        "client_secret": settings.mcp_auth0_client_secret,
        "audience": settings.auth0_audience,
    }
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(url, json=payload)
            response.raise_for_status()
            token_payload = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise UpstreamError("Unable to obtain an Auth0 access token for MCP") from exc

    token = token_payload.get("access_token") if isinstance(token_payload, dict) else None
    if not isinstance(token, str) or not token:
        raise UpstreamError("Auth0 returned no access token for MCP")
    return token
