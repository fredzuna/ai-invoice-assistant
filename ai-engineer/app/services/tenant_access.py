from fastapi import HTTPException
from psycopg_pool import AsyncConnectionPool


async def resolve_tenant_id(
    pool: AsyncConnectionPool,
    auth0_subject: str,
) -> str:
    """Resolve a verified Auth0 subject to its authorized tenant."""
    if not isinstance(auth0_subject, str) or not auth0_subject.strip():
        raise HTTPException(status_code=403, detail="Tenant access denied")

    async with pool.connection() as conn:
        cursor = await conn.execute(
            "SELECT tenant_id "
            "FROM tenant_memberships "
            "WHERE auth0_subject = %s",
            (auth0_subject.strip(),),
        )
        membership = await cursor.fetchone()

    if membership is None:
        raise HTTPException(status_code=403, detail="Tenant access denied")

    tenant_id = membership["tenant_id"]
    if not isinstance(tenant_id, str) or not tenant_id:
        raise HTTPException(status_code=403, detail="Tenant access denied")
    return tenant_id
