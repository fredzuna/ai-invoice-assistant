CREATE TABLE tenant_memberships (
    auth0_subject text PRIMARY KEY,
    tenant_id text NOT NULL REFERENCES tenants (id) ON DELETE CASCADE,
    UNIQUE (auth0_subject)
);

CREATE INDEX tenant_memberships_tenant_idx ON tenant_memberships (tenant_id);
