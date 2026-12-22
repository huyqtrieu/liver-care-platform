-- Dev only (runs once, on an empty pgdata volume). ADR-017 / review CP1 G6:
--   liver_care        = bootstrap superuser from POSTGRES_USER; not used by the app.
--   liver_care_owner  = owns the schema, runs migrations.
--   liver_care_app    = runtime role; gets DML through default privileges. Audit append-only is enforced by
--                       REVOKE UPDATE, DELETE ON audit_events in the audit migration (M1 T5).
-- Passwords are dev placeholders; never reuse them elsewhere.
CREATE ROLE liver_care_owner LOGIN PASSWORD 'liver_care_owner';
CREATE ROLE liver_care_app LOGIN PASSWORD 'liver_care_app';

GRANT CONNECT ON DATABASE liver_care TO liver_care_owner, liver_care_app;
-- drizzle-kit migrate creates its journal schema (`drizzle`) on first run.
GRANT CREATE ON DATABASE liver_care TO liver_care_owner;
ALTER SCHEMA public OWNER TO liver_care_owner;
GRANT USAGE ON SCHEMA public TO liver_care_app;

ALTER DEFAULT PRIVILEGES FOR ROLE liver_care_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO liver_care_app;
ALTER DEFAULT PRIVILEGES FOR ROLE liver_care_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO liver_care_app;
