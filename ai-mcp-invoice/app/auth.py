from functools import lru_cache
from typing import Any
from urllib.parse import urlsplit, urlunsplit

import jwt
from fastapi import HTTPException, Request
from jwt import PyJWKClient, PyJWKClientConnectionError, PyJWKClientError

from app.config import Settings, get_settings


class Auth0ConfigurationError(ValueError):
    pass


class Auth0Unavailable(RuntimeError):
    pass


class InvalidAuth0Token(ValueError):
    pass


def auth0_base_url(domain: str) -> str:
    value = domain.strip()
    if "://" not in value:
        value = f"https://{value}"
    try:
        parsed = urlsplit(value)
    except ValueError as exc:
        raise Auth0ConfigurationError("AUTH0_DOMAIN must be an HTTPS host") from exc
    if (
        parsed.scheme != "https"
        or not parsed.netloc
        or not parsed.hostname
        or parsed.username is not None
        or parsed.password is not None
        or parsed.path not in ("", "/")
        or parsed.query
        or parsed.fragment
    ):
        raise Auth0ConfigurationError("AUTH0_DOMAIN must be an HTTPS host")
    return urlunsplit((parsed.scheme, parsed.netloc, "", "", ""))


def _jwks_url(domain: str) -> str:
    return f"{auth0_base_url(domain)}/.well-known/jwks.json"


@lru_cache(maxsize=8)
def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(jwks_url, timeout=5, cache_jwk_set=True, lifespan=300)


def validate_auth0_token(token: str, settings: Settings) -> dict[str, Any]:
    domain = settings.auth0_domain
    audience = settings.auth0_audience
    issuer = settings.auth0_issuer
    if not domain or not audience or not issuer:
        raise Auth0ConfigurationError(
            "AUTH0_DOMAIN, AUTH0_AUDIENCE, and AUTH0_ISSUER must all be configured"
        )

    jwks_url = _jwks_url(domain)
    try:
        signing_key = _get_jwks_client(jwks_url).get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            audience=audience,
            issuer=issuer,
            options={"require": ["exp", "sub"]},
        )
    except PyJWKClientConnectionError as exc:
        raise Auth0Unavailable("Unable to retrieve Auth0 signing keys") from exc
    except (jwt.PyJWTError, PyJWKClientError) as exc:
        raise InvalidAuth0Token("The bearer token is invalid") from exc
    return claims


def get_current_user(request: Request) -> dict[str, Any]:
    authorization = request.headers.get("Authorization", "")
    scheme, separator, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not separator or not token.strip():
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        return validate_auth0_token(token.strip(), get_settings())
    except Auth0ConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Auth0Unavailable as exc:
        raise HTTPException(status_code=503, detail="Authentication provider unavailable") from exc
    except InvalidAuth0Token as exc:
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
